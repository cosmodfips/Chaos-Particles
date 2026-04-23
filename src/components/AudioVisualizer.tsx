import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls, Stars } from '@react-three/drei';
import { EffectComposer, Bloom, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import { useEmotionStore } from '../store/useEmotionStore';
import { useParticleConfigStore } from '../store/useParticleConfigStore';
import { useMusicStore } from '../store/useMusicStore';
import { audioAnalyzer } from '../utils/audio';
import { useRenderModeStore } from '../store/useRenderModeStore';
import { useVideoExpressionStore } from '../store/useVideoExpressionStore';
import { FrameProcessor } from '../modules/video-expression/FrameProcessor';
import { VideoStreamAdapter } from '../modules/video-expression/VideoStreamAdapter';
import type { VideoExpressionConfig } from '../modules/video-expression/types';

// Custom Shader Material for particles
const ParticlesMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uAudioData: { value: 0 },
    uColor: { value: new THREE.Color('#0055aa') },
    uNoiseScale: { value: 0.5 },
    uDisplacementScale: { value: 0.2 },
    uOpacity: { value: 0.8 },
    uMouse: { value: new THREE.Vector3(0, 0, 0) },
    uShape: { value: 0.0 },
    uVideoMode: { value: 0.0 },
    uVideoReady: { value: 0.0 },
    uVideoTexture: { value: null as THREE.Texture | null },
    uVideoTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
    uVideoAspect: { value: 1.0 },
    uVideoAssistMode: { value: 0.0 },
    uVideoAnalysisReady: { value: 0.0 },
    uVideoAnalysisTexture: { value: null as THREE.Texture | null },
    uVideoAnalysisTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
    uVideoLayerCount: { value: 2.0 },
    uVideoLayerDistance: { value: 1.0 },
    uVideoLayerParticipation: { value: 0.58 },
    uVideoLayerDepthSpacing: { value: 0.2 },
    uVideoLayerRotationOffset: { value: 0.0 },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uAudioData;
    uniform float uNoiseScale;
    uniform float uDisplacementScale;
    uniform vec3 uMouse;
    uniform float uShape;
    uniform float uVideoMode;
    uniform float uVideoReady;
    uniform sampler2D uVideoTexture;
    uniform vec2 uVideoTexel;
    uniform float uVideoAspect;
    uniform float uVideoAssistMode;
    uniform float uVideoAnalysisReady;
    uniform sampler2D uVideoAnalysisTexture;
    uniform vec2 uVideoAnalysisTexel;
    uniform float uVideoLayerCount;
    uniform float uVideoLayerDistance;
    uniform float uVideoLayerParticipation;
    uniform float uVideoLayerDepthSpacing;
    uniform float uVideoLayerRotationOffset;

    attribute float size;
    attribute vec3 customColor;
    attribute vec2 videoUv;
    attribute float videoSeed;

    varying vec3 vColor;
    varying float vVideoMask;
    varying float vVideoLayerMix;

    float getLuma(vec3 color) {
      return dot(color, vec3(0.2126, 0.7152, 0.0722));
    }
    
    // Simplex 3D Noise 
    vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}

    float snoise(vec3 v){ 
      const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
      const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i  = floor(v + dot(v, C.yyy) );
      vec3 x0 = v - i + dot(i, C.xxx) ;
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min( g.xyz, l.zxy );
      vec3 i2 = max( g.xyz, l.zxy );
      vec3 x1 = x0 - i1 + 1.0 * C.xxx;
      vec3 x2 = x0 - i2 + 2.0 * C.xxx;
      vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
      i = mod(i, 289.0 ); 
      vec4 p = permute( permute( permute( 
                 i.z + vec4(0.0, i1.z, i2.z, 1.0 )) 
               + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
               + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
      float n_ = 1.0/7.0; 
      vec3  ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z *ns.z);  
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_ );    
      vec4 x = x_ *ns.x + ns.yyyy;
      vec4 y = y_ *ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4( x.xy, y.xy );
      vec4 b1 = vec4( x.zw, y.zw );
      vec4 s0 = floor(b0)*2.0 + 1.0;
      vec4 s1 = floor(b1)*2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
      vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
      vec3 p0 = vec3(a0.xy,h.x);
      vec3 p1 = vec3(a0.zw,h.y);
      vec3 p2 = vec3(a1.xy,h.z);
      vec3 p3 = vec3(a1.zw,h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
      p0 *= norm.x;
      p1 *= norm.y;
      p2 *= norm.z;
      p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                    dot(p2,x2), dot(p3,x3) ) );
    }

    // Curl Noise for Cunning/Twisting effect
    vec3 curlNoise(vec3 p) {
      const float e = .1;
      vec3 dx = vec3(e, 0.0, 0.0);
      vec3 dy = vec3(0.0, e, 0.0);
      vec3 dz = vec3(0.0, 0.0, e);

      vec3 p_x0 = vec3(snoise(p - dx), snoise(p - dx + vec3(12.3)), snoise(p - dx + vec3(45.6)));
      vec3 p_x1 = vec3(snoise(p + dx), snoise(p + dx + vec3(12.3)), snoise(p + dx + vec3(45.6)));
      vec3 p_y0 = vec3(snoise(p - dy), snoise(p - dy + vec3(12.3)), snoise(p - dy + vec3(45.6)));
      vec3 p_y1 = vec3(snoise(p + dy), snoise(p + dy + vec3(12.3)), snoise(p + dy + vec3(45.6)));
      vec3 p_z0 = vec3(snoise(p - dz), snoise(p - dz + vec3(12.3)), snoise(p - dz + vec3(45.6)));
      vec3 p_z1 = vec3(snoise(p + dz), snoise(p + dz + vec3(12.3)), snoise(p + dz + vec3(45.6)));

      float x = p_y1.z - p_y0.z - p_z1.y + p_z0.y;
      float y = p_z1.x - p_z0.x - p_x1.z + p_x0.z;
      float z = p_x1.y - p_x0.y - p_y1.x + p_y0.x;

      return normalize(vec3(x, y, z) / (2.0 * e));
    }

    void main() {
      vColor = customColor;
      vVideoMask = 1.0;
      vVideoLayerMix = 0.0;
      float videoLuma = 0.0;
      float videoEdge = 0.0;
      
      vec3 dir = normalize(position);
      vec3 newPosition = position;
      float audioEffect = uAudioData * 0.015;
      
      float distToMouse = distance(position, uMouse);
      float repulsion = smoothstep(2.5, 0.0, distToMouse);
      vec3 mouseDir = normalize(position - uMouse);

      // Shape-specific displacement
      if (uShape < 0.5) { // Calm (0.0)
        vec3 noisePos = position * uNoiseScale + uTime * 0.2;
        float noiseValue = snoise(noisePos);
        newPosition += dir * noiseValue * uDisplacementScale * (1.0 + audioEffect);
        newPosition += dir * audioEffect * 0.3;
      }
      else if (uShape < 1.5) { // Angry (1.0)
        vec3 noisePos = position * uNoiseScale + uTime * 0.8;
        float noiseValue = abs(snoise(noisePos));
        newPosition += dir * pow(noiseValue, 3.0) * uDisplacementScale * 3.0 * (1.0 + audioEffect * 5.0);
        newPosition += dir * audioEffect * 1.5;
        newPosition += curlNoise(position * 5.0 + uTime) * 0.1 * audioEffect;
      }
      else if (uShape < 2.5) { // Cunning (2.0)
        vec3 cNoise = curlNoise(position * uNoiseScale + uTime * 0.4);
        newPosition += cNoise * uDisplacementScale * (1.0 + audioEffect * 2.0);
        newPosition.y *= 1.0 + sin(uTime + position.x) * 0.3;
      }
      else if (uShape < 3.5) { // Joy (3.0)
        vec3 noisePos = position * uNoiseScale + uTime * 0.5;
        float noiseValue = snoise(noisePos);
        float pulse = sin(uTime * 5.0 + length(position)) * 0.5 + 0.5;
        newPosition += dir * noiseValue * uDisplacementScale * (1.0 + pulse * 2.0 + audioEffect * 4.0);
      }
      else if (uShape < 4.5) { // Silent (4.0)
        newPosition *= 0.6 + snoise(position * 0.5 + uTime * 0.1) * 0.05;
      }
      else { // Charming (5.0)
        float ripple = sin(length(position.xz) * 5.0 - uTime * 2.0) * 0.1;
        newPosition.y += ripple * uDisplacementScale * (1.0 + audioEffect);
        vec3 noisePos = position * uNoiseScale + uTime * 0.3;
        newPosition += dir * snoise(noisePos) * (uDisplacementScale * 0.5);
      }

      // Apply Mouse Repulsion globally
      newPosition += mouseDir * repulsion * 1.5 * (1.0 - uVideoMode);

      if (uVideoMode > 0.5 && uVideoReady > 0.5) {
        vec2 uv = vec2(videoUv.x, 1.0 - videoUv.y);
        vec3 videoColor;
        vec3 shiftedVideoColor = vec3(0.0);
        vec2 sourceTexel = uVideoTexel;
        vec2 edgeDir = vec2(0.0);
        if (uVideoAssistMode > 0.5 && uVideoAnalysisReady > 0.5) {
          sourceTexel = uVideoAnalysisTexel;
          vec4 analysis = texture2D(uVideoAnalysisTexture, uv);
          videoColor = analysis.rgb;
          videoLuma = getLuma(videoColor);
          float left = getLuma(texture2D(uVideoAnalysisTexture, uv - vec2(uVideoAnalysisTexel.x, 0.0)).rgb);
          float right = getLuma(texture2D(uVideoAnalysisTexture, uv + vec2(uVideoAnalysisTexel.x, 0.0)).rgb);
          float up = getLuma(texture2D(uVideoAnalysisTexture, uv - vec2(0.0, uVideoAnalysisTexel.y)).rgb);
          float down = getLuma(texture2D(uVideoAnalysisTexture, uv + vec2(0.0, uVideoAnalysisTexel.y)).rgb);
          videoEdge = clamp((abs(right - left) + abs(down - up)) * 1.35, 0.0, 1.0);
          edgeDir = vec2(right - left, down - up);
          float edgeMask = smoothstep(0.04, 0.74, videoEdge);
          vVideoMask = clamp(max(analysis.a, edgeMask * 0.96), 0.0, 1.0);
        } else {
          vec2 sampleOffset = vec2((videoSeed - 0.5) * uVideoTexel.x, (fract(videoSeed * 17.13) - 0.5) * uVideoTexel.y);
          vec3 c0 = texture2D(uVideoTexture, uv).rgb;
          vec3 c1 = texture2D(uVideoTexture, uv + sampleOffset).rgb;
          vec3 c2 = texture2D(uVideoTexture, uv + vec2(-sampleOffset.y, sampleOffset.x)).rgb;
          videoColor = c0 * 0.58 + c1 * 0.26 + c2 * 0.16;
          vec3 toneCompressed = videoColor / (videoColor + vec3(0.62));
          videoColor = mix(videoColor, toneCompressed, 0.72);
          videoLuma = getLuma(videoColor);

          float left = texture2D(uVideoTexture, uv - vec2(uVideoTexel.x, 0.0)).r;
          float right = texture2D(uVideoTexture, uv + vec2(uVideoTexel.x, 0.0)).r;
          float up = texture2D(uVideoTexture, uv - vec2(0.0, uVideoTexel.y)).r;
          float down = texture2D(uVideoTexture, uv + vec2(0.0, uVideoTexel.y)).r;
          videoEdge = clamp((abs(right - left) + abs(down - up)) * 1.6, 0.0, 1.0);
          edgeDir = vec2(right - left, down - up);

          float brightMask = smoothstep(0.1, 0.9, videoLuma);
          float edgeMask = smoothstep(0.035, 0.72, videoEdge);
          float foregroundMask = smoothstep(0.12, 0.88, videoLuma * 0.72 + videoEdge * 0.95);
          vVideoMask = clamp(max(foregroundMask, max(brightMask * 0.86, edgeMask * 0.98)), 0.0, 1.0);
        }

        float edgeDirLen = length(edgeDir);
        vec2 edgeNormal =
          edgeDirLen > 0.0001
            ? edgeDir / edgeDirLen
            : vec2(cos(videoSeed * 6.28318), sin(videoSeed * 6.28318));
        vec2 tangent = vec2(-edgeNormal.y, edgeNormal.x);
        float totalLayers = max(1.0, floor(uVideoLayerCount + 0.5));
        float layerSeed = fract(videoSeed * 23.17 + videoUv.x * 3.7 + videoUv.y * 5.1);
        float layerIndex = floor(layerSeed * totalLayers);
        float humanLayer = layerIndex + 1.0;
        float layerProgress = totalLayers > 1.0 ? layerIndex / (totalLayers - 1.0) : 0.0;
        float contentLayerCount = floor((totalLayers + 1.0) * 0.5);
        float contentOrdinal = floor(layerIndex * 0.5);
        float angleStep = contentLayerCount > 0.0 ? 6.28318530718 / contentLayerCount : 0.0;
        float angle = uVideoLayerRotationOffset + contentOrdinal * angleStep;
        vec2 layerDir = edgeNormal * cos(angle) + tangent * sin(angle);
        vec2 layerTan = vec2(-layerDir.y, layerDir.x);
        float oddMask = step(0.5, mod(humanLayer, 2.0));
        float evenMask = 1.0 - oddMask;
        float oddExtraMask = oddMask * step(1.5, humanLayer);
        float evenOrdinal = floor(layerIndex * 0.5);
        float peakWeight = pow(0.5, evenOrdinal + 1.0);
        float baseDistance = (1.35 + videoSeed * 1.2) * (sourceTexel.x + sourceTexel.y) * 3.2 * uVideoLayerDistance;
        float oddStrength =
          oddExtraMask *
          smoothstep(0.06, 0.62, videoEdge) *
          smoothstep(0.12, 0.95, vVideoMask) *
          uVideoLayerParticipation;
        float evenStrength =
          evenMask *
          smoothstep(0.08, 0.8, videoEdge) *
          smoothstep(0.12, 0.95, vVideoMask) *
          peakWeight *
          uVideoLayerParticipation;
        float layerStrength = max(oddStrength, evenStrength);
        vec2 shiftedUv = clamp(
          uv + layerDir * baseDistance * oddExtraMask + layerTan * (videoSeed - 0.5) * baseDistance * 0.45 * oddExtraMask,
          sourceTexel * 2.0,
          vec2(1.0) - sourceTexel * 2.0
        );
        if (oddStrength > 0.001) {
          if (uVideoAssistMode > 0.5 && uVideoAnalysisReady > 0.5) {
            shiftedVideoColor = texture2D(uVideoAnalysisTexture, shiftedUv).rgb;
          } else {
            vec3 s0 = texture2D(uVideoTexture, shiftedUv).rgb;
            vec3 s1 = texture2D(uVideoTexture, shiftedUv + layerTan * baseDistance * 0.35).rgb;
            vec3 shiftedCompressed = s0 / (s0 + vec3(0.62));
            shiftedVideoColor = mix(s0 * 0.7 + s1 * 0.3, shiftedCompressed, 0.66);
          }
        } else {
          shiftedVideoColor = videoColor;
        }

        vec2 centered = (videoUv - vec2(0.5)) * 2.0;
        float shiftedLuma = getLuma(shiftedVideoColor);
        vec2 shiftedCentered = (shiftedUv - vec2(0.5)) * 2.0;
        float zDepth = (1.0 - videoLuma) * 0.92 - videoEdge * 0.32 + (videoSeed - 0.5) * 0.18;
        float shiftedDepth =
          zDepth +
          (layerProgress - 0.12) * uVideoLayerDepthSpacing +
          oddStrength * (0.08 + videoEdge * 0.14) +
          evenStrength * (0.16 + videoEdge * 0.26) +
          (shiftedLuma - videoLuma) * 0.16;
        vec3 videoPosition = vec3(centered.x * uVideoAspect * 3.7, -centered.y * 3.7, zDepth);
        vec3 shiftedPosition = vec3(
          shiftedCentered.x * uVideoAspect * 3.74,
          -shiftedCentered.y * 3.74,
          shiftedDepth
        );
        vec3 layeredVideoPosition = mix(videoPosition, shiftedPosition, oddStrength);
        layeredVideoPosition.z += evenStrength * (0.2 + videoEdge * 0.28);
        newPosition = mix(position, videoPosition, 0.96);
        newPosition = mix(newPosition, layeredVideoPosition, clamp(0.76 + layerStrength * 0.28, 0.0, 1.0));
        vVideoLayerMix = layerStrength;
        vec3 peakColor = videoColor * (1.0 + evenStrength * 0.55) + vec3(evenStrength * 0.05);
        vec3 layeredColor = mix(videoColor, shiftedVideoColor, oddStrength * 0.82);
        vColor = mix(layeredColor, peakColor, evenStrength);
      }

      vec4 mvPosition = modelViewMatrix * vec4(newPosition, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      
      // Dynamic point size emphasizing distance, audio, and mouse interaction
      float pointScale = 1.0 + audioEffect * 0.2 + repulsion * 2.0;
      if (uVideoMode > 0.5 && uVideoReady > 0.5) {
        float sizeMask = clamp(videoEdge * 0.86 + (1.0 - videoLuma) * 0.2 + vVideoMask * 0.26, 0.0, 1.0);
        pointScale = 0.82 + sizeMask * 0.96 + vVideoLayerMix * 0.56;
      }
      gl_PointSize = size * (15.0 / -mvPosition.z) * pointScale;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uVideoMode;

    varying vec3 vColor;
    varying float vVideoMask;
    varying float vVideoLayerMix;

    void main() {
      // Extremely sharp, tiny dot
      float distanceToCenter = distance(gl_PointCoord, vec2(0.5));
      if (distanceToCenter > 0.5) discard;
      
      // Almost solid core with minimal soft edge for antialiasing
      float alpha = 1.0 - smoothstep(0.4, 0.5, distanceToCenter);
      
      // Blend base color with vertex specific color (same as original)
      vec3 finalColor = mix(uColor, vColor, mix(0.7, 1.0, uVideoMode));
      finalColor = mix(finalColor, finalColor * 1.08 + vec3(0.035), vVideoLayerMix * uVideoMode * 0.45);
      float mask = mix(1.0, vVideoMask, uVideoMode);
      float finalAlpha =
        alpha * uOpacity * pow(mask, mix(1.0, 1.2, uVideoMode)) * (1.0 + vVideoLayerMix * uVideoMode * 0.38);
      if (finalAlpha < 0.03) discard;

      gl_FragColor = vec4(finalColor, finalAlpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const createVideoAnalysisMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      uVideoTexture: { value: null as THREE.Texture | null },
      uVideoReady: { value: 0.0 },
      uVideoTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
      uBrightBias: { value: 0.12 },
      uMaskBoost: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uVideoTexture;
      uniform float uVideoReady;
      uniform vec2 uVideoTexel;
      uniform float uBrightBias;
      uniform float uMaskBoost;

      varying vec2 vUv;

      float getLuma(vec3 color) {
        return dot(color, vec3(0.2126, 0.7152, 0.0722));
      }

      void main() {
        if (uVideoReady < 0.5) {
          gl_FragColor = vec4(0.0);
          return;
        }

        vec2 texel = uVideoTexel * 1.15;
        vec3 c0 = texture2D(uVideoTexture, vUv).rgb;
        vec3 c1 = texture2D(uVideoTexture, vUv + vec2(texel.x, 0.0)).rgb;
        vec3 c2 = texture2D(uVideoTexture, vUv + vec2(0.0, texel.y)).rgb;
        vec3 mixedColor = c0 * 0.6 + c1 * 0.22 + c2 * 0.18;
        vec3 toneCompressed = mixedColor / (mixedColor + vec3(0.6 - uBrightBias * 0.18));
        vec3 finalColor = mix(mixedColor, toneCompressed, 0.72 + uBrightBias * 0.16);
        float centerLuma = getLuma(finalColor);

        float left = getLuma(texture2D(uVideoTexture, vUv - vec2(texel.x, 0.0)).rgb);
        float right = getLuma(texture2D(uVideoTexture, vUv + vec2(texel.x, 0.0)).rgb);
        float up = getLuma(texture2D(uVideoTexture, vUv - vec2(0.0, texel.y)).rgb);
        float down = getLuma(texture2D(uVideoTexture, vUv + vec2(0.0, texel.y)).rgb);
        float edge = clamp((abs(right - left) + abs(down - up)) * 1.4, 0.0, 1.0);
        float brightMask = smoothstep(0.1, 0.92, centerLuma);
        float edgeMask = smoothstep(0.04, 0.72, edge);
        float foregroundMask = smoothstep(0.12, 0.9, centerLuma * 0.74 + edge * 0.94 + uMaskBoost);
        float finalMask = clamp(max(foregroundMask, max(brightMask * 0.84, edgeMask * 0.96)), 0.0, 1.0);

        gl_FragColor = vec4(finalColor, finalMask);
      }
    `,
    depthWrite: false,
    depthTest: false,
  });

const ParticleSystem = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const videoDebugPointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(ParticlesMaterial);
  const analysisMaterialRef = useRef<THREE.ShaderMaterial | null>(null);
  const analysisSceneRef = useRef<THREE.Scene | null>(null);
  const analysisCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const analysisTargetRef = useRef<THREE.WebGLRenderTarget | null>(null);

  const audioSource = useAppStore(state => state.audioSource);
  const asrText = useAppStore(state => state.asrText);
  const isMusicPlaying = useMusicStore(state => state.isPlaying);
  const renderMode = useRenderModeStore(state => state.renderMode);
  const videoExpression = useVideoExpressionStore();
  
  // 使用粒子配置 store（实时响应参数面板修改）
  const particleConfig = useParticleConfigStore();
  
  // 使用情绪 store 获取当前情绪（用于其他情绪相关逻辑）
  const emotionConfig = useEmotionStore(state => state.getCurrentEmotion());

  // 使用粒子配置中的粒子数量（实时响应）
  const particleCount = particleConfig.particleCount;
  const isVideoMode = videoExpression.enabled && renderMode !== 'text';
  const useGpuVideoPipeline = isVideoMode;
  const useGpuAssistProcessing = isVideoMode && videoExpression.processingMode === 'gpu_assist';
  const streamAdapterRef = useRef(new VideoStreamAdapter());
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const videoTextureRef = useRef<THREE.VideoTexture | null>(null);
  const lastVideoSampleRef = useRef(0);
  const flowMomentumRef = useRef<Float32Array>(new Float32Array(particleCount * 2));
  const videoTargetPositionsRef = useRef<Float32Array>(new Float32Array(particleCount * 3));
  const fadeVideoParticlesRef = useRef<() => void>(() => {});
  const videoDebugRef = useRef<{ key: string; time: number }>({ key: '', time: 0 });
  const debugUiFlushRef = useRef(0);
  const [videoDebugState, setVideoDebugState] = useState({
    enabled: videoExpression.enabled,
    renderMode,
    isVideoMode,
    sourceType: videoExpression.sourceType,
    processingMode: videoExpression.processingMode,
    branch: 'idle',
    readyState: -1,
    videoWidth: 0,
    videoHeight: 0,
    currentTime: 0,
    sampleCount: 0,
    activeParticleCount: 0,
    note: '等待视频模式',
  });
  const videoDebugStateRef = useRef(videoDebugState);

  const videoConfig: VideoExpressionConfig = useMemo(() => ({
    enabled: videoExpression.enabled,
    renderMode,
    sampleWidth: videoExpression.sampleWidth,
    sampleHeight: videoExpression.sampleHeight,
    sampleStep: videoExpression.sampleStep,
    brightBias: videoExpression.brightBias,
    lumaThresholdShift: videoExpression.lumaThresholdShift,
    edgeThreshold: videoExpression.edgeThreshold,
    motionThreshold: videoExpression.motionThreshold,
    temporalSmoothing: videoExpression.temporalSmoothing,
    flowStrength: videoExpression.flowStrength,
    pointSize: videoExpression.pointSize,
    maxPoints: videoExpression.maxPoints,
    shaderLayerCount: videoExpression.shaderLayerCount,
    shaderDeflectionDistance: videoExpression.shaderDeflectionDistance,
    shaderParticipation: videoExpression.shaderParticipation,
    shaderDepthSpacing: videoExpression.shaderDepthSpacing,
    shaderRotationOffset: videoExpression.shaderRotationOffset,
  }), [
    videoExpression.enabled,
    videoExpression.sampleWidth,
    videoExpression.sampleHeight,
    videoExpression.sampleStep,
    videoExpression.brightBias,
    videoExpression.lumaThresholdShift,
    videoExpression.edgeThreshold,
    videoExpression.motionThreshold,
    videoExpression.temporalSmoothing,
    videoExpression.flowStrength,
    videoExpression.pointSize,
    videoExpression.maxPoints,
    videoExpression.shaderLayerCount,
    videoExpression.shaderDeflectionDistance,
    videoExpression.shaderParticipation,
    videoExpression.shaderDepthSpacing,
    videoExpression.shaderRotationOffset,
    renderMode,
  ]);

  const frameProcessorRef = useRef<FrameProcessor | null>(null);
  if (!frameProcessorRef.current) {
    frameProcessorRef.current = new FrameProcessor(videoConfig);
  }

  useEffect(() => {
    frameProcessorRef.current?.updateConfig(videoConfig);
  }, [videoConfig]);

  useEffect(() => {
    flowMomentumRef.current = new Float32Array(particleCount * 2);
    videoTargetPositionsRef.current = new Float32Array(particleCount * 3);
  }, [particleCount]);

  useEffect(() => {
    pushVideoDebug({
      branch: isVideoMode ? 'video-mode-active' : 'video-mode-inactive',
      readyState: videoElementRef.current?.readyState ?? -1,
      videoWidth: videoElementRef.current?.videoWidth ?? 0,
      videoHeight: videoElementRef.current?.videoHeight ?? 0,
      currentTime: videoElementRef.current?.currentTime ?? 0,
      sampleCount: 0,
      activeParticleCount: 0,
      note: isVideoMode ? '已进入视频模式，等待视频帧' : '当前未进入视频模式',
    }, { force: true });
  }, [isVideoMode, renderMode, videoExpression.enabled, videoExpression.sourceType, videoExpression.processingMode]);

  useEffect(() => {
    if (!analysisMaterialRef.current) {
      analysisMaterialRef.current = createVideoAnalysisMaterial();
    }
    if (!analysisSceneRef.current) {
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), analysisMaterialRef.current);
      scene.add(quad);
      analysisSceneRef.current = scene;
      analysisCameraRef.current = camera;
    }
    if (!analysisTargetRef.current) {
      analysisTargetRef.current = new THREE.WebGLRenderTarget(
        Math.max(1, videoExpression.sampleWidth),
        Math.max(1, videoExpression.sampleHeight),
        {
          depthBuffer: false,
          stencilBuffer: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
        }
      );
    }

    analysisTargetRef.current.setSize(
      Math.max(1, videoExpression.sampleWidth),
      Math.max(1, videoExpression.sampleHeight)
    );
    analysisTargetRef.current.texture.generateMipmaps = false;
    analysisTargetRef.current.texture.colorSpace = THREE.SRGBColorSpace;
    materialRef.current.uniforms.uVideoAnalysisTexture.value = analysisTargetRef.current.texture;
    materialRef.current.uniforms.uVideoAnalysisTexel.value.set(
      1 / Math.max(1, videoExpression.sampleWidth),
      1 / Math.max(1, videoExpression.sampleHeight)
    );
  }, [videoExpression.sampleWidth, videoExpression.sampleHeight]);

  useEffect(() => {
    return () => {
      if (analysisTargetRef.current) {
        analysisTargetRef.current.dispose();
        analysisTargetRef.current = null;
      }
      if (analysisMaterialRef.current) {
        analysisMaterialRef.current.dispose();
        analysisMaterialRef.current = null;
      }
      if (analysisSceneRef.current) {
        analysisSceneRef.current.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
          }
        });
        analysisSceneRef.current = null;
      }
      analysisCameraRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isVideoMode && videoDebugPointsRef.current) {
      videoDebugPointsRef.current.geometry.setDrawRange(0, 0);
    }
  }, [isVideoMode]);

  useEffect(() => {
    if (!isVideoMode) {
      fadeVideoParticlesRef.current();
      pushVideoDebug({
        branch: 'video-effect-disabled',
        readyState: -1,
        videoWidth: 0,
        videoHeight: 0,
        currentTime: 0,
        sampleCount: 0,
        activeParticleCount: 0,
        note: '视频模式未激活，主粒子继续走文字/球体逻辑',
      }, { force: true });
      if (videoElementRef.current) {
        videoElementRef.current.pause();
        videoElementRef.current.srcObject = null;
        videoElementRef.current.src = '';
      }
      if (videoTextureRef.current) {
        videoTextureRef.current.dispose();
        videoTextureRef.current = null;
      }
      materialRef.current.uniforms.uVideoTexture.value = null;
      materialRef.current.uniforms.uVideoReady.value = 0.0;
      streamAdapterRef.current.release();
      return;
    }

    let active = true;
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    videoElementRef.current = video;
    pushVideoDebug({
      branch: 'video-element-created',
      readyState: video.readyState,
      note: '已创建 video 元素，开始初始化源',
    }, { force: true });

    const initVideo = async () => {
      try {
        if (videoExpression.sourceType === 'local') {
          if (!videoExpression.localVideoUrl) {
            pushVideoDebug({
              branch: 'missing-local-url',
              readyState: video.readyState,
              note: '本地视频 URL 为空',
            }, { force: true });
            logVideoDebug('missing-local-url', '[Video] 本地视频 URL 为空，未开始初始化');
            return;
          }
          video.src = videoExpression.localVideoUrl;
          video.load();
          pushVideoDebug({
            branch: 'loading-local-video',
            readyState: video.readyState,
            note: '正在加载本地视频',
          }, { force: true });
        } else {
          const existingStream = audioAnalyzer.getStream();
          const { stream } = await streamAdapterRef.current.acquire(existingStream);
          if (!active) return;
          video.srcObject = stream;
          pushVideoDebug({
            branch: 'loading-screen-stream',
            readyState: video.readyState,
            note: '已挂接屏幕流，等待视频就绪',
          }, { force: true });
        }
        await new Promise<void>((resolve, reject) => {
          const handleReady = () => {
            cleanup();
            resolve();
          };
          const handleError = () => {
            cleanup();
            reject(new Error('视频资源加载失败'));
          };
          const cleanup = () => {
            video.removeEventListener('loadeddata', handleReady);
            video.removeEventListener('canplay', handleReady);
            video.removeEventListener('error', handleError);
          };
          video.addEventListener('loadeddata', handleReady, { once: true });
          video.addEventListener('canplay', handleReady, { once: true });
          video.addEventListener('error', handleError, { once: true });
        });
        if (!active) return;
        pushVideoDebug({
          branch: 'video-ready',
          readyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          currentTime: video.currentTime,
          note: '视频已就绪，准备播放',
        }, { force: true });

        if (useGpuVideoPipeline) {
          if (videoTextureRef.current) {
            videoTextureRef.current.dispose();
          }
          const videoTexture = new THREE.VideoTexture(video);
          videoTexture.minFilter = THREE.LinearFilter;
          videoTexture.magFilter = THREE.LinearFilter;
          videoTexture.generateMipmaps = false;
          videoTexture.colorSpace = THREE.SRGBColorSpace;
          videoTextureRef.current = videoTexture;
          materialRef.current.uniforms.uVideoTexture.value = videoTexture;
          materialRef.current.uniforms.uVideoTexel.value.set(1 / Math.max(1, video.videoWidth), 1 / Math.max(1, video.videoHeight));
          materialRef.current.uniforms.uVideoAspect.value = video.videoWidth > 0 && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : 1.0;
          materialRef.current.uniforms.uVideoReady.value = 1.0;
        } else {
          materialRef.current.uniforms.uVideoTexture.value = null;
          materialRef.current.uniforms.uVideoReady.value = 0.0;
        }

        await video.play();
        pushVideoDebug({
          branch: 'video-playing',
          readyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          currentTime: video.currentTime,
          note: '视频播放中，等待粒子采样链路接管',
        }, { force: true });
      } catch (error) {
        pushVideoDebug({
          branch: 'video-init-error',
          readyState: video.readyState,
          note: error instanceof Error ? error.message : '视频初始化失败',
        }, { force: true });
        console.error('视频源初始化失败:', error);
      }
    };

    initVideo();

    return () => {
      active = false;
      if (videoElementRef.current) {
        videoElementRef.current.pause();
        videoElementRef.current.srcObject = null;
      }
      if (videoTextureRef.current) {
        videoTextureRef.current.dispose();
        videoTextureRef.current = null;
      }
      materialRef.current.uniforms.uVideoTexture.value = null;
      materialRef.current.uniforms.uVideoReady.value = 0.0;
      streamAdapterRef.current.release();
      pushVideoDebug({
        branch: 'video-cleanup',
        readyState: -1,
        videoWidth: 0,
        videoHeight: 0,
        currentTime: 0,
        sampleCount: 0,
        activeParticleCount: 0,
        note: '视频资源已清理',
      }, { force: true });
    };
  }, [isVideoMode, videoExpression.sourceType, videoExpression.localVideoUrl]);

  // Create text coordinates by drawing text to a hidden canvas and reading pixels
  const textCoordinates = useMemo(() => {
    if (renderMode === 'video') {
      return [];
    }

    const canvas = document.createElement('canvas');
    canvas.width = particleConfig.canvasWidth;
    canvas.height = particleConfig.canvasHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];

    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Dynamically adjust font size based on text length
    const textLen = asrText.length;
    let fontSize = particleConfig.fontSize;
    if (textLen > 5) fontSize = particleConfig.fontSizeLarge;
    if (textLen > 10) fontSize = particleConfig.fontSizeMedium;
    if (textLen > 15) fontSize = particleConfig.fontSizeSmall;

    // Support Chinese characters properly
    ctx.font = `900 ${fontSize}px "Helvetica Neue", Helvetica, Arial, "PingFang SC", "Hiragino Sans GB", "Heiti SC", "Microsoft YaHei", "WenQuanYi Micro Hei", sans-serif`;
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Split long text into multiple lines if needed
    if (textLen > 8) {
      const halfLen = Math.ceil(textLen / 2);
      let line1 = asrText.substring(0, halfLen);
      let line2 = asrText.substring(halfLen);
      // Adjust for better Chinese splitting
      if (asrText.charCodeAt(halfLen - 1) > 127 && asrText.charCodeAt(halfLen) <= 127) {
        line1 = asrText.substring(0, halfLen);
        line2 = asrText.substring(halfLen);
      }
      ctx.fillText(line1, canvas.width / 2, canvas.height / 2 - fontSize * 0.3);
      ctx.fillText(line2, canvas.width / 2, canvas.height / 2 + fontSize * 0.7);
    } else {
      ctx.fillText(asrText, canvas.width / 2, canvas.height / 2);
    }

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const coords: THREE.Vector3[] = [];
    const scale = particleConfig.pixelScale;

    // 逐像素采样
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const i = (y * canvas.width + x) * 4;
        const r = imgData[i];

        if (r > particleConfig.brightnessThreshold) {
          const pX = (x - canvas.width / 2) * scale;
          const pY = -(y - canvas.height / 2) * scale;
          const pZ = (Math.random() - 0.5) * particleConfig.zScatter;
          coords.push(new THREE.Vector3(pX, pY, pZ));
        }
      }
    }

    console.log(`文字 "${asrText}" 生成了 ${coords.length} 个粒子坐标`);
    return coords;
  }, [asrText, particleConfig, renderMode]);

  // 粒子当前位置只在粒子总数变化时初始化，避免文本切换时回退到基础球体
  const positions = useMemo(() => {
    const next = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 3.5 + Math.pow(hashFloat(i, 0.71), 3.0) * 2.0;
      const theta = hashFloat(i, 1.93) * Math.PI * 2;
      const phi = Math.acos(hashFloat(i, 3.17) * 2 - 1);
      const p = i * 3;
      next[p] = r * Math.sin(phi) * Math.cos(theta);
      next[p + 1] = r * Math.sin(phi) * Math.sin(theta);
      next[p + 2] = r * Math.cos(phi);
    }
    return next;
  }, [particleCount]);

  // 目标位会在文本更新时被原位覆写，实现流式过渡
  const targetPositions = useMemo(() => {
    const next = new Float32Array(particleCount * 3);
    next.set(positions);
    return next;
  }, [particleCount, positions]);

  const [colors, sizes] = useMemo(() => {
    const nextColors = new Float32Array(particleCount * 3);
    const nextSizes = new Float32Array(particleCount);
    const color = new THREE.Color();
    const baseHue = ((particleConfig.textHue + particleConfig.haloHue) / 2) % 360 / 360;

    for (let i = 0; i < particleCount; i++) {
      const p = i * 3;
      color.setHSL(baseHue + (hashFloat(i, 6.83) - 0.5) * 0.08, 0.8, 0.6);
      nextColors[p] = color.r;
      nextColors[p + 1] = color.g;
      nextColors[p + 2] = color.b;
      nextSizes[i] = hashFloat(i, 8.21) * 0.35 + 0.05;
    }

    return [nextColors, nextSizes];
  }, [particleCount, particleConfig.haloHue, particleConfig.textHue]);

  const seededTextStartRef = useRef(false);

  useEffect(() => {
    const textLen = textCoordinates.length;
    let textBounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    if (textLen > 0) {
      textBounds = {
        minX: Number.POSITIVE_INFINITY,
        maxX: Number.NEGATIVE_INFINITY,
        minY: Number.POSITIVE_INFINITY,
        maxY: Number.NEGATIVE_INFINITY,
      };
      for (const coord of textCoordinates) {
        textBounds.minX = Math.min(textBounds.minX, coord.x);
        textBounds.maxX = Math.max(textBounds.maxX, coord.x);
        textBounds.minY = Math.min(textBounds.minY, coord.y);
        textBounds.maxY = Math.max(textBounds.maxY, coord.y);
      }
    }

    const textCenterX = (textBounds.minX + textBounds.maxX) * 0.5;
    const textCenterY = (textBounds.minY + textBounds.maxY) * 0.5;
    const textParticleThreshold = Math.floor(particleCount * particleConfig.textParticleRatio);

    for (let i = 0; i < particleCount; i++) {
      const p = i * 3;
      if (textLen > 0) {
        if (i < textParticleThreshold) {
          const coord = textCoordinates[Math.floor(hashFloat(i, 12.17) * textLen)];
          targetPositions[p] = coord.x + (hashFloat(i, 14.11) - 0.5) * particleConfig.scatterAmount;
          targetPositions[p + 1] = coord.y + (hashFloat(i, 15.37) - 0.5) * particleConfig.scatterAmount;
          targetPositions[p + 2] = coord.z + (hashFloat(i, 16.61) - 0.5) * particleConfig.zScatter;
        } else {
          const angle = hashFloat(i, 17.89) * Math.PI * 2;
          const radius =
            particleConfig.haloRadiusMin +
            hashFloat(i, 19.23) * (particleConfig.haloRadiusMax - particleConfig.haloRadiusMin);
          targetPositions[p] = textCenterX + Math.cos(angle) * radius;
          targetPositions[p + 1] = textCenterY + Math.sin(angle) * radius;
          targetPositions[p + 2] = (hashFloat(i, 20.71) - 0.5) * particleConfig.haloZSpread;
        }
      } else {
        const r = 3.5 + Math.pow(hashFloat(i, 22.07), 3.0) * 2.0;
        const theta = hashFloat(i, 23.43) * Math.PI * 2;
        const phi = Math.acos(hashFloat(i, 24.79) * 2 - 1);
        targetPositions[p] = r * Math.sin(phi) * Math.cos(theta);
        targetPositions[p + 1] = r * Math.sin(phi) * Math.sin(theta);
        targetPositions[p + 2] = r * Math.cos(phi);
      }
    }

    if (particleConfig.skipInitialSphere && textLen > 0 && !seededTextStartRef.current) {
      positions.set(targetPositions);
      seededTextStartRef.current = true;
      if (pointsRef.current) {
        pointsRef.current.geometry.attributes.position.needsUpdate = true;
      }
    }
  }, [particleCount, particleConfig, positions, targetPositions, textCoordinates]);

  const [videoDebugPositions, videoDebugColors] = useMemo(() => {
    return [
      new Float32Array(particleCount * 3),
      new Float32Array(particleCount * 3),
    ];
  }, [particleCount]);

  const [videoUvs, videoSeeds] = useMemo(() => {
    const uvs = new Float32Array(particleCount * 2);
    const seeds = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const h1 = halton(i + 1, 2);
      const h2 = halton(i + 1, 3);
      const jitterX = (hashFloat(i, 1.73) - 0.5) * 0.012;
      const jitterY = (hashFloat(i, 9.41) - 0.5) * 0.012;
      const u = THREE.MathUtils.clamp(h1 + jitterX, 0, 1);
      const v = THREE.MathUtils.clamp(h2 + jitterY, 0, 1);
      const uvIdx = i * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = v;
      seeds[i] = hashFloat(i, 37.2);
    }

    return [uvs, seeds];
  }, [particleCount]);

  fadeVideoParticlesRef.current = () => {
    if (!pointsRef.current) return;
    const colorAttr = pointsRef.current.geometry.attributes.customColor as THREE.BufferAttribute;
    const sizeAttr = pointsRef.current.geometry.attributes.size as THREE.BufferAttribute;
    const sizeArray = sizeAttr.array as Float32Array;

    for (let i = 0; i < particleCount; i++) {
      const dst = i * 3;
      sizeArray[i] = THREE.MathUtils.lerp(sizeArray[i], 0, 0.35);
      colors[dst] = THREE.MathUtils.lerp(colors[dst], 0, 0.35);
      colors[dst + 1] = THREE.MathUtils.lerp(colors[dst + 1], 0, 0.35);
      colors[dst + 2] = THREE.MathUtils.lerp(colors[dst + 2], 0, 0.35);
    }

    colorAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  };

  function logVideoDebug(key: string, message: string, ...args: unknown[]) {
    const now = performance.now();
    const last = videoDebugRef.current;
    if (last.key === key && now - last.time < 1000) {
      return;
    }
    videoDebugRef.current = { key, time: now };
    console.warn(message, ...args);
  }

  function pushVideoDebug(
    patch: Partial<typeof videoDebugState>,
    options?: { force?: boolean }
  ) {
    const prev = videoDebugStateRef.current;
    const next = {
      ...prev,
      enabled: videoExpression.enabled,
      renderMode,
      isVideoMode,
      sourceType: videoExpression.sourceType,
      processingMode: videoExpression.processingMode,
      ...patch,
    };
    videoDebugStateRef.current = next;

    const now = performance.now();
    const importantChanged =
      next.branch !== prev.branch ||
      next.readyState !== prev.readyState ||
      next.sampleCount !== prev.sampleCount ||
      next.activeParticleCount !== prev.activeParticleCount ||
      next.note !== prev.note ||
      next.videoWidth !== prev.videoWidth ||
      next.videoHeight !== prev.videoHeight;

    if (options?.force || importantChanged || now - debugUiFlushRef.current > 120) {
      debugUiFlushRef.current = now;
      setVideoDebugState(next);
    }
  }

  function hashFloat(index: number, salt: number) {
    const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function halton(index: number, base: number) {
    let result = 0;
    let f = 1 / base;
    let i = index;
    while (i > 0) {
      result += f * (i % base);
      i = Math.floor(i / base);
      f /= base;
    }
    return result;
  }

  // Initial geometry setup
  useEffect(() => {
    if (pointsRef.current) {
      pointsRef.current.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      pointsRef.current.geometry.setAttribute('customColor', new THREE.BufferAttribute(colors, 3));
      pointsRef.current.geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      pointsRef.current.geometry.setAttribute('videoUv', new THREE.BufferAttribute(videoUvs, 2));
      pointsRef.current.geometry.setAttribute('videoSeed', new THREE.BufferAttribute(videoSeeds, 1));
    }
  }, [colors, sizes, videoSeeds, videoUvs]);

  useFrame((state) => {
    if (!pointsRef.current || !frameProcessorRef.current || !isVideoMode) {
      return;
    }

    if (!videoElementRef.current) {
      materialRef.current.uniforms.uVideoReady.value = 0.0;
      materialRef.current.uniforms.uVideoAnalysisReady.value = 0.0;
      pushVideoDebug({
        branch: 'missing-video-element',
        readyState: -1,
        sampleCount: 0,
        activeParticleCount: 0,
        note: 'videoElementRef 为空',
      });
      logVideoDebug('missing-video-element', '[Video] videoElementRef 为空');
      fadeVideoParticlesRef.current();
      if (videoDebugPointsRef.current) {
        videoDebugPointsRef.current.geometry.setDrawRange(0, 0);
      }
      return;
    }

    if (videoElementRef.current.readyState < 2) {
      materialRef.current.uniforms.uVideoReady.value = 0.0;
      materialRef.current.uniforms.uVideoAnalysisReady.value = 0.0;
      pushVideoDebug({
        branch: 'waiting-video-ready',
        readyState: videoElementRef.current.readyState,
        videoWidth: videoElementRef.current.videoWidth,
        videoHeight: videoElementRef.current.videoHeight,
        currentTime: videoElementRef.current.currentTime,
        sampleCount: 0,
        activeParticleCount: 0,
        note: '视频元素存在，但还没达到可采样状态',
      });
      logVideoDebug(
        `not-ready-${videoElementRef.current.readyState}`,
        '[Video] 视频未就绪, readyState =',
        videoElementRef.current.readyState
      );
      fadeVideoParticlesRef.current();
      if (videoDebugPointsRef.current) {
        videoDebugPointsRef.current.geometry.setDrawRange(0, 0);
      }
      return;
    }

    if (useGpuVideoPipeline) {
      materialRef.current.uniforms.uVideoReady.value = 1.0;
      if (
        useGpuAssistProcessing &&
        analysisMaterialRef.current &&
        analysisSceneRef.current &&
        analysisCameraRef.current &&
        analysisTargetRef.current &&
        videoTextureRef.current
      ) {
        analysisMaterialRef.current.uniforms.uVideoTexture.value = videoTextureRef.current;
        analysisMaterialRef.current.uniforms.uVideoReady.value = 1.0;
        analysisMaterialRef.current.uniforms.uVideoTexel.value.set(
          1 / Math.max(1, videoElementRef.current.videoWidth),
          1 / Math.max(1, videoElementRef.current.videoHeight)
        );
        analysisMaterialRef.current.uniforms.uBrightBias.value = videoExpression.brightBias;
        analysisMaterialRef.current.uniforms.uMaskBoost.value = Math.max(0, -videoExpression.lumaThresholdShift * 0.45);

        const previousTarget = state.gl.getRenderTarget();
        state.gl.setRenderTarget(analysisTargetRef.current);
        state.gl.clear();
        state.gl.render(analysisSceneRef.current, analysisCameraRef.current);
        state.gl.setRenderTarget(previousTarget);
        materialRef.current.uniforms.uVideoAnalysisReady.value = 1.0;
      } else {
        materialRef.current.uniforms.uVideoAnalysisReady.value = 0.0;
      }
      if (videoDebugPointsRef.current) {
        videoDebugPointsRef.current.geometry.setDrawRange(0, 0);
      }
      pushVideoDebug({
        branch: useGpuAssistProcessing ? 'gpu-video-assist' : 'gpu-video-baseline',
        readyState: videoElementRef.current.readyState,
        videoWidth: videoElementRef.current.videoWidth,
        videoHeight: videoElementRef.current.videoHeight,
        currentTime: videoElementRef.current.currentTime,
        sampleCount: particleCount,
        activeParticleCount: particleCount,
        note: useGpuAssistProcessing
          ? 'GPU 先离屏分析，再由主粒子 shader 读取分析纹理'
          : '当前基线：主粒子 shader 直接采样视频纹理',
      });
      return;
    }

    const now = state.clock.getElapsedTime();
    if (now - lastVideoSampleRef.current < 1 / 24) return;
    lastVideoSampleRef.current = now;

    const result = frameProcessorRef.current.process(videoElementRef.current, renderMode);
    const colorAttr = pointsRef.current.geometry.attributes.customColor as THREE.BufferAttribute;
    const sizeAttr = pointsRef.current.geometry.attributes.size as THREE.BufferAttribute;
    const sizeArray = sizeAttr.array as Float32Array;
    if (result.count <= 0) {
      pushVideoDebug({
        branch: 'empty-frame-result',
        readyState: videoElementRef.current.readyState,
        videoWidth: videoElementRef.current.videoWidth,
        videoHeight: videoElementRef.current.videoHeight,
        currentTime: videoElementRef.current.currentTime,
        sampleCount: result.count,
        activeParticleCount: 0,
        note: 'FrameProcessor 已运行，但当前帧没有采样点',
      });
      logVideoDebug('empty-frame-result', '[Video] FrameProcessor 返回 0 个采样点');
      fadeVideoParticlesRef.current();
      if (videoDebugPointsRef.current) {
        videoDebugPointsRef.current.geometry.setDrawRange(0, 0);
      }
      return;
    }
    logVideoDebug('frame-result-ok', '[Video] 采样点数:', result.count);

    const activeParticleCount = Math.min(particleCount, result.count);
    const blend = renderMode === 'video' ? 0.82 : 0.4;
    const flowMomentum = flowMomentumRef.current;

    for (let i = 0; i < particleCount; i++) {
      const dst = i * 3;
      const vf = i * 2;
      if (i < activeParticleCount) {
        const s = i;
        const src = s * 3;
        flowMomentum[vf] *= 0.75;
        flowMomentum[vf + 1] *= 0.75;

        videoTargetPositionsRef.current[dst] = THREE.MathUtils.lerp(
          videoTargetPositionsRef.current[dst],
          result.positions[src],
          blend
        );
        videoTargetPositionsRef.current[dst + 1] = THREE.MathUtils.lerp(
          videoTargetPositionsRef.current[dst + 1],
          result.positions[src + 1],
          blend
        );
        videoTargetPositionsRef.current[dst + 2] = THREE.MathUtils.lerp(
          videoTargetPositionsRef.current[dst + 2],
          result.positions[src + 2],
          blend
        );

        colors[dst] = THREE.MathUtils.lerp(colors[dst], result.colors[src], 0.25);
        colors[dst + 1] = THREE.MathUtils.lerp(colors[dst + 1], result.colors[src + 1], 0.25);
        colors[dst + 2] = THREE.MathUtils.lerp(colors[dst + 2], result.colors[src + 2], 0.25);
        const luminance = result.colors[src] * 0.2126 + result.colors[src + 1] * 0.7152 + result.colors[src + 2] * 0.0722;
        const targetSize = 0.03 + luminance * 0.16;
        sizeArray[i] = THREE.MathUtils.lerp(sizeArray[i], targetSize, 0.35);
        continue;
      }

      flowMomentum[vf] *= 0.7;
      flowMomentum[vf + 1] *= 0.7;
      colors[dst] = THREE.MathUtils.lerp(colors[dst], 0, 0.28);
      colors[dst + 1] = THREE.MathUtils.lerp(colors[dst + 1], 0, 0.28);
      colors[dst + 2] = THREE.MathUtils.lerp(colors[dst + 2], 0, 0.28);
      sizeArray[i] = THREE.MathUtils.lerp(sizeArray[i], 0, 0.3);
    }
    colorAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;

    if (videoDebugPointsRef.current) {
      const debugGeometry = videoDebugPointsRef.current.geometry;
      const debugPositionAttr = debugGeometry.attributes.position as THREE.BufferAttribute;
      const debugColorAttr = debugGeometry.attributes.color as THREE.BufferAttribute;

      for (let i = 0; i < activeParticleCount; i++) {
        const src = i * 3;
        videoDebugPositions[src] = result.positions[src];
        videoDebugPositions[src + 1] = result.positions[src + 1];
        videoDebugPositions[src + 2] = result.positions[src + 2];
        videoDebugColors[src] = result.colors[src];
        videoDebugColors[src + 1] = result.colors[src + 1];
        videoDebugColors[src + 2] = result.colors[src + 2];
      }

      debugGeometry.setDrawRange(0, activeParticleCount);
      debugPositionAttr.needsUpdate = true;
      debugColorAttr.needsUpdate = true;
    }

    pushVideoDebug({
      branch: 'frame-mapped',
      readyState: videoElementRef.current.readyState,
      videoWidth: videoElementRef.current.videoWidth,
      videoHeight: videoElementRef.current.videoHeight,
      currentTime: videoElementRef.current.currentTime,
      sampleCount: result.count,
      activeParticleCount,
      note: '视频采样点已写入主粒子目标与独立调试点层',
    });
  });

  useFrame((state) => {
    if (!materialRef.current || !pointsRef.current) return;

    const targetColor = new THREE.Color(isVideoMode ? '#ffffff' : emotionConfig.color);
    const gpuVideoActive = isVideoMode && useGpuVideoPipeline;
    const gpuAssistActive =
      gpuVideoActive &&
      useGpuAssistProcessing &&
      materialRef.current.uniforms.uVideoAnalysisReady.value > 0.5;
    materialRef.current.uniforms.uColor.value.lerp(targetColor, isVideoMode ? 0.12 : 0.05);
    materialRef.current.blending = isVideoMode ? THREE.NormalBlending : THREE.AdditiveBlending;
    materialRef.current.uniforms.uVideoMode.value = gpuVideoActive ? 1.0 : 0.0;
    materialRef.current.uniforms.uVideoAssistMode.value = gpuAssistActive ? 1.0 : 0.0;
    materialRef.current.uniforms.uVideoLayerCount.value = videoExpression.shaderLayerCount;
    materialRef.current.uniforms.uVideoLayerDistance.value = videoExpression.shaderDeflectionDistance;
    materialRef.current.uniforms.uVideoLayerParticipation.value = videoExpression.shaderParticipation;
    materialRef.current.uniforms.uVideoLayerDepthSpacing.value = videoExpression.shaderDepthSpacing;
    materialRef.current.uniforms.uVideoLayerRotationOffset.value = THREE.MathUtils.degToRad(
      videoExpression.shaderRotationOffset
    );
    materialRef.current.uniforms.uVideoReady.value =
      gpuVideoActive && !!videoTextureRef.current && (videoElementRef.current?.readyState ?? 0) >= 2 ? 1.0 : 0.0;
    if (!gpuVideoActive) {
      materialRef.current.uniforms.uVideoAnalysisReady.value = 0.0;
    }
    if (gpuVideoActive && videoElementRef.current) {
      materialRef.current.uniforms.uVideoAspect.value =
        videoElementRef.current.videoWidth > 0 && videoElementRef.current.videoHeight > 0
          ? videoElementRef.current.videoWidth / videoElementRef.current.videoHeight
          : 1.0;
    }

    const targetNoise = isVideoMode ? 0.02 : emotionConfig.noiseScale;
    const curNoise = materialRef.current.uniforms.uNoiseScale.value;
    materialRef.current.uniforms.uNoiseScale.value = THREE.MathUtils.lerp(curNoise, targetNoise, isVideoMode ? 0.2 : 0.05);

    const targetDisp = isVideoMode ? 0.0 : emotionConfig.displacement;
    const curDisp = materialRef.current.uniforms.uDisplacementScale.value;
    materialRef.current.uniforms.uDisplacementScale.value = THREE.MathUtils.lerp(curDisp, targetDisp, isVideoMode ? 0.2 : 0.05);

    const targetShape = isVideoMode ? 0.0 : emotionConfig.shape;
    const curShape = materialRef.current.uniforms.uShape.value;
    materialRef.current.uniforms.uShape.value = THREE.MathUtils.lerp(curShape, targetShape, isVideoMode ? 0.22 : 0.1);

    const mouseX = (state.pointer.x * state.viewport.width) / 2;
    const mouseY = (state.pointer.y * state.viewport.height) / 2;
    materialRef.current.uniforms.uMouse.value.lerp(new THREE.Vector3(mouseX, mouseY, 0), 0.1);

    materialRef.current.uniforms.uTime.value += (isVideoMode ? 0.18 : emotionConfig.speed) * 0.02;

    if (isVideoMode) {
      pointsRef.current.rotation.y = THREE.MathUtils.lerp(pointsRef.current.rotation.y, 0, 0.08);
      pointsRef.current.rotation.x = THREE.MathUtils.lerp(pointsRef.current.rotation.x, 0, 0.08);
    } else {
      pointsRef.current.rotation.y = Math.sin(state.clock.elapsedTime * emotionConfig.speed * 0.1) * 0.2 * (particleConfig.rotationSpeed / 0.05);
      pointsRef.current.rotation.x = Math.sin(state.clock.elapsedTime * emotionConfig.speed * 0.15) * 0.1 * (particleConfig.rotationSpeed / 0.05);
    }

    materialRef.current.uniforms.uOpacity.value = particleConfig.particleOpacity;

    // Get Audio Data
    if (!isVideoMode && (audioSource !== 'none' || isMusicPlaying)) {
      const audioData = audioAnalyzer.getFrequencyData();
      const curAudio = materialRef.current.uniforms.uAudioData.value;
      materialRef.current.uniforms.uAudioData.value = THREE.MathUtils.lerp(curAudio, audioData, 0.2);
    } else {
      const curAudio = materialRef.current.uniforms.uAudioData.value;
      materialRef.current.uniforms.uAudioData.value = THREE.MathUtils.lerp(curAudio, 0, 0.1);
    }
  });

  // Streaming transition logic
  useFrame(() => {
    if (!pointsRef.current) return;
    if (isVideoMode && useGpuVideoPipeline) return;

    const currentPositions = pointsRef.current.geometry.attributes.position.array as Float32Array;
    const target = isVideoMode ? videoTargetPositionsRef.current : targetPositions;
    let needsUpdate = false;

    for (let i = 0; i < particleCount * 3; i++) {
      const diff = target[i] - currentPositions[i];
      if (Math.abs(diff) > 0.001) {
        currentPositions[i] += diff * particleConfig.transitionSpeed;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      pointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  const shouldShowVideoDebug = videoExpression.enabled || renderMode !== 'text';

  return (
    <>
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={particleCount} array={positions} itemSize={3} />
          <bufferAttribute attach="attributes-customColor" count={particleCount} array={colors} itemSize={3} />
          <bufferAttribute attach="attributes-size" count={particleCount} array={sizes} itemSize={1} />
          <bufferAttribute attach="attributes-videoUv" count={particleCount} array={videoUvs} itemSize={2} />
          <bufferAttribute attach="attributes-videoSeed" count={particleCount} array={videoSeeds} itemSize={1} />
        </bufferGeometry>
        <primitive object={materialRef.current} attach="material" />
      </points>

      <points ref={videoDebugPointsRef} visible={isVideoMode && !useGpuVideoPipeline} renderOrder={2}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={particleCount} array={videoDebugPositions} itemSize={3} />
          <bufferAttribute attach="attributes-color" count={particleCount} array={videoDebugColors} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial
          size={Math.max(0.03, videoExpression.pointSize * 0.85)}
          vertexColors
          transparent
          opacity={0.72}
          depthWrite={false}
          depthTest={false}
          blending={THREE.NormalBlending}
        />
      </points>

      {shouldShowVideoDebug && (
        <Html fullscreen>
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              pointerEvents: 'none',
              background: 'rgba(0, 0, 0, 0.72)',
              color: '#e6f1ff',
              border: '1px solid rgba(120, 180, 255, 0.35)',
              borderRadius: 8,
              padding: '10px 12px',
              fontFamily: 'Consolas, Monaco, monospace',
              fontSize: 12,
              lineHeight: 1.5,
              minWidth: 280,
              whiteSpace: 'pre-line',
            }}
          >
            {[
              `Video Debug`,
              `enabled: ${String(videoDebugState.enabled)}`,
              `renderMode: ${videoDebugState.renderMode}`,
              `isVideoMode: ${String(videoDebugState.isVideoMode)}`,
              `sourceType: ${videoDebugState.sourceType}`,
              `processingMode: ${videoDebugState.processingMode}`,
              `branch: ${videoDebugState.branch}`,
              `readyState: ${videoDebugState.readyState}`,
              `videoSize: ${videoDebugState.videoWidth} x ${videoDebugState.videoHeight}`,
              `currentTime: ${videoDebugState.currentTime.toFixed(2)}`,
              `sampleCount: ${videoDebugState.sampleCount}`,
              `activeParticles: ${videoDebugState.activeParticleCount}`,
              `note: ${videoDebugState.note}`,
            ].join('\n')}
          </div>
        </Html>
      )}
    </>
  );
};

// Bloom 组件 - 使用粒子配置中的参数（实时响应参数面板）
const BloomEffect = () => {
  const particleConfig = useParticleConfigStore();
  const renderMode = useRenderModeStore(state => state.renderMode);
  const videoEnabled = useVideoExpressionStore(state => state.enabled);
  const isVideoMode = videoEnabled && renderMode !== 'text';
  return (
    <Bloom
      luminanceThreshold={isVideoMode ? 0.9 : particleConfig.bloomThreshold}
      luminanceSmoothing={particleConfig.bloomSmoothing}
      height={particleConfig.bloomHeight}
      intensity={isVideoMode ? Math.min(0.08, particleConfig.bloomIntensity * 0.1) : particleConfig.bloomIntensity}
    />
  );
};

export const AudioVisualizer = () => {
  return (
    <>
      <color attach="background" args={['#020202']} />
      <ambientLight intensity={0.05} />
      <Stars radius={100} depth={50} count={3000} factor={2} saturation={0} fade speed={0.5} />

      <ParticleSystem />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={5}
        maxDistance={20}
        autoRotate={false}
      />

      <EffectComposer>
        <BloomEffect />
        <Noise opacity={0.025} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};
