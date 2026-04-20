import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import { EffectComposer, Bloom, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import { useEmotionStore } from '../store/useEmotionStore';
import { useParticleConfigStore } from '../store/useParticleConfigStore';
import { useMusicStore } from '../store/useMusicStore';
import { audioAnalyzer } from '../utils/audio';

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
    uShape: { value: 0.0 }
  },
  vertexShader: `
    uniform float uTime;
    uniform float uAudioData;
    uniform float uNoiseScale;
    uniform float uDisplacementScale;
    uniform vec3 uMouse;
    uniform float uShape;

    attribute float size;
    attribute vec3 customColor;

    varying vec3 vColor;
    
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
      newPosition += mouseDir * repulsion * 1.5;

      vec4 mvPosition = modelViewMatrix * vec4(newPosition, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      
      // Dynamic point size emphasizing distance, audio, and mouse interaction
      gl_PointSize = size * (15.0 / -mvPosition.z) * (1.0 + audioEffect * 0.2 + repulsion * 2.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uOpacity;

    varying vec3 vColor;

    void main() {
      // Extremely sharp, tiny dot
      float distanceToCenter = distance(gl_PointCoord, vec2(0.5));
      if (distanceToCenter > 0.5) discard;
      
      // Almost solid core with minimal soft edge for antialiasing
      float alpha = 1.0 - smoothstep(0.4, 0.5, distanceToCenter);
      
      // Blend base color with vertex specific color (same as original)
      vec3 finalColor = mix(uColor, vColor, 0.7);
      
      gl_FragColor = vec4(finalColor, alpha * uOpacity);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const ParticleSystem = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(ParticlesMaterial);

  const audioSource = useAppStore(state => state.audioSource);
  const asrText = useAppStore(state => state.asrText);
  const isMusicPlaying = useMusicStore(state => state.isPlaying);
  
  // 使用粒子配置 store（实时响应参数面板修改）
  const particleConfig = useParticleConfigStore();
  
  // 使用情绪 store 获取当前情绪（用于其他情绪相关逻辑）
  const emotionConfig = useEmotionStore(state => state.getCurrentEmotion());

  // 使用粒子配置中的粒子数量（实时响应）
  const particleCount = particleConfig.particleCount;

  // Create text coordinates by drawing text to a hidden canvas and reading pixels
  const textCoordinates = useMemo(() => {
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
  }, [asrText, particleConfig]);

  // Generate particles based on text coordinates
  const [positions, targetPositions, colors, sizes] = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    const targetPositions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);

    const color = new THREE.Color();
    const textLen = textCoordinates.length;

    // 计算文字边界框，用于光晕分布
    let textBounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    if (textLen > 0) {
      for (const coord of textCoordinates) {
        textBounds.minX = Math.min(textBounds.minX, coord.x);
        textBounds.maxX = Math.max(textBounds.maxX, coord.x);
        textBounds.minY = Math.min(textBounds.minY, coord.y);
        textBounds.maxY = Math.max(textBounds.maxY, coord.y);
      }
    }

    const textParticleThreshold = particleCount * particleConfig.textParticleRatio;

    for (let i = 0; i < particleCount; i++) {
      // 1. 计算目标位置
      if (textLen > 0) {
        if (i < textParticleThreshold) {
          const coord = textCoordinates[Math.floor(Math.random() * textLen)];
          targetPositions[i * 3] = coord.x + (Math.random() - 0.5) * particleConfig.scatterAmount;
          targetPositions[i * 3 + 1] = coord.y + (Math.random() - 0.5) * particleConfig.scatterAmount;
          targetPositions[i * 3 + 2] = coord.z + (Math.random() - 0.5) * particleConfig.zScatter;
        } else {
          const angle = Math.random() * Math.PI * 2;
          const radius = particleConfig.haloRadiusMin + Math.random() * (particleConfig.haloRadiusMax - particleConfig.haloRadiusMin);
          const textCenterX = (textBounds.minX + textBounds.maxX) / 2;
          const textCenterY = (textBounds.minY + textBounds.maxY) / 2;

          targetPositions[i * 3] = textCenterX + Math.cos(angle) * radius;
          targetPositions[i * 3 + 1] = textCenterY + Math.sin(angle) * radius;
          targetPositions[i * 3 + 2] = (Math.random() - 0.5) * particleConfig.haloZSpread;
        }
      } else {
        const r = 3.5 + Math.pow(Math.random(), 3.0) * 2.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        targetPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        targetPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        targetPositions[i * 3 + 2] = r * Math.cos(phi);
      }

      // 2. 设置初始位置
      if (particleConfig.skipInitialSphere && textLen > 0) {
        positions[i * 3] = targetPositions[i * 3];
        positions[i * 3 + 1] = targetPositions[i * 3 + 1];
        positions[i * 3 + 2] = targetPositions[i * 3 + 2];
      } else {
        const r = 3.5 + Math.pow(Math.random(), 3.0) * 2.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
      }

      const baseHue = ((particleConfig.textHue + particleConfig.haloHue) / 2) % 360 / 360;
      color.setHSL(baseHue + (Math.random() - 0.5) * 0.08, 0.8, 0.6);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;

      sizes[i] = Math.random() * 0.35 + 0.05;
    }

    return [positions, targetPositions, colors, sizes];
  }, [particleCount, textCoordinates, particleConfig]);

  // Initial geometry setup
  useEffect(() => {
    if (pointsRef.current) {
      pointsRef.current.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      pointsRef.current.geometry.setAttribute('customColor', new THREE.BufferAttribute(colors, 3));
      pointsRef.current.geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    }
  }, [colors, sizes]);

  useFrame((state) => {
    if (!materialRef.current || !pointsRef.current) return;

    const targetColor = new THREE.Color(emotionConfig.color);
    materialRef.current.uniforms.uColor.value.lerp(targetColor, 0.05);

    const curNoise = materialRef.current.uniforms.uNoiseScale.value;
    materialRef.current.uniforms.uNoiseScale.value = THREE.MathUtils.lerp(curNoise, emotionConfig.noiseScale, 0.05);

    const curDisp = materialRef.current.uniforms.uDisplacementScale.value;
    materialRef.current.uniforms.uDisplacementScale.value = THREE.MathUtils.lerp(curDisp, emotionConfig.displacement, 0.05);

    const curShape = materialRef.current.uniforms.uShape.value;
    materialRef.current.uniforms.uShape.value = THREE.MathUtils.lerp(curShape, emotionConfig.shape, 0.1);

    const mouseX = (state.pointer.x * state.viewport.width) / 2;
    const mouseY = (state.pointer.y * state.viewport.height) / 2;
    materialRef.current.uniforms.uMouse.value.lerp(new THREE.Vector3(mouseX, mouseY, 0), 0.1);

    materialRef.current.uniforms.uTime.value += emotionConfig.speed * 0.02;

    pointsRef.current.rotation.y = Math.sin(state.clock.elapsedTime * emotionConfig.speed * 0.1) * 0.2 * (particleConfig.rotationSpeed / 0.05);
    pointsRef.current.rotation.x = Math.sin(state.clock.elapsedTime * emotionConfig.speed * 0.15) * 0.1 * (particleConfig.rotationSpeed / 0.05);

    materialRef.current.uniforms.uOpacity.value = particleConfig.particleOpacity;

    // Get Audio Data
    if (audioSource !== 'none' || isMusicPlaying) {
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

    const currentPositions = pointsRef.current.geometry.attributes.position.array as Float32Array;
    let needsUpdate = false;

    for (let i = 0; i < particleCount * 3; i++) {
      const diff = targetPositions[i] - currentPositions[i];
      if (Math.abs(diff) > 0.001) {
        currentPositions[i] += diff * particleConfig.transitionSpeed;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      pointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={particleCount} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-customColor" count={particleCount} array={colors} itemSize={3} />
        <bufferAttribute attach="attributes-size" count={particleCount} array={sizes} itemSize={1} />
      </bufferGeometry>
      <primitive object={materialRef.current} attach="material" />
    </points>
  );
};

// Bloom 组件 - 使用粒子配置中的参数（实时响应参数面板）
const BloomEffect = () => {
  const particleConfig = useParticleConfigStore();
  return (
    <Bloom
      luminanceThreshold={particleConfig.bloomThreshold}
      luminanceSmoothing={particleConfig.bloomSmoothing}
      height={particleConfig.bloomHeight}
      intensity={particleConfig.bloomIntensity}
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
