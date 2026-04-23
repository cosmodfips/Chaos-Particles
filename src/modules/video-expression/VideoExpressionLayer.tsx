import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { audioAnalyzer } from '../../utils/audio';
import { useRenderModeStore } from '../../store/useRenderModeStore';
import { useVideoExpressionStore } from '../../store/useVideoExpressionStore';
import { FrameProcessor } from './FrameProcessor';
import { VideoStreamAdapter } from './VideoStreamAdapter';
import type { VideoExpressionConfig } from './types';

const TARGET_FPS = 24;

export const VideoExpressionLayer: React.FC = () => {
  const renderMode = useRenderModeStore((state) => state.renderMode);
  const {
    enabled,
    sampleWidth,
    sampleHeight,
    sampleStep,
    brightBias,
    lumaThresholdShift,
    edgeThreshold,
    motionThreshold,
    temporalSmoothing,
    flowStrength,
    pointSize,
    maxPoints,
    shaderLayerCount,
    shaderDeflectionDistance,
    shaderParticipation,
    shaderDepthSpacing,
    shaderRotationOffset,
  } = useVideoExpressionStore();

  const isActive = enabled && renderMode !== 'text';
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);
  const streamAdapterRef = useRef(new VideoStreamAdapter());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSampleTimeRef = useRef(0);

  const config: VideoExpressionConfig = useMemo(
    () => ({
      enabled,
      renderMode,
      sampleWidth,
      sampleHeight,
      sampleStep,
      brightBias,
      lumaThresholdShift,
      edgeThreshold,
      motionThreshold,
      temporalSmoothing,
      flowStrength,
      pointSize,
      maxPoints,
      shaderLayerCount,
      shaderDeflectionDistance,
      shaderParticipation,
      shaderDepthSpacing,
      shaderRotationOffset,
    }),
    [
      enabled,
      renderMode,
      sampleWidth,
      sampleHeight,
      sampleStep,
      brightBias,
      lumaThresholdShift,
      edgeThreshold,
      motionThreshold,
      temporalSmoothing,
      flowStrength,
      pointSize,
      maxPoints,
      shaderLayerCount,
      shaderDeflectionDistance,
      shaderParticipation,
      shaderDepthSpacing,
      shaderRotationOffset,
    ]
  );

  const processorRef = useRef<FrameProcessor | null>(null);
  if (!processorRef.current) {
    processorRef.current = new FrameProcessor(config);
  }

  useEffect(() => {
    processorRef.current?.updateConfig(config);
  }, [config]);

  useEffect(() => {
    if (!isActive) {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
      streamAdapterRef.current.release();
      return;
    }

    let mounted = true;
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    videoRef.current = video;

    const init = async () => {
      try {
        const existingStream = audioAnalyzer.getStream();
        const { stream } = await streamAdapterRef.current.acquire(existingStream);
        if (!mounted) return;
        video.srcObject = stream;
        await video.play();
      } catch (error) {
        console.error('视频表达模块启动失败:', error);
      }
    };

    init();

    return () => {
      mounted = false;
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
      streamAdapterRef.current.release();
    };
  }, [isActive]);

  useFrame((state) => {
    if (!isActive) {
      if (pointsRef.current) pointsRef.current.visible = false;
      return;
    }

    if (!pointsRef.current || !processorRef.current || !videoRef.current) return;
    if (videoRef.current.readyState < 2) return;

    pointsRef.current.visible = true;

    const now = state.clock.getElapsedTime();
    if (now - lastSampleTimeRef.current < 1 / TARGET_FPS) return;
    lastSampleTimeRef.current = now;

    const result = processorRef.current.process(videoRef.current, renderMode);
    const geometry = pointsRef.current.geometry;

    const positionAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const colorAttr = geometry.getAttribute('color') as THREE.BufferAttribute;

    positionAttr.array.set(result.positions.subarray(0, result.count * 3), 0);
    colorAttr.array.set(result.colors.subarray(0, result.count * 3), 0);
    positionAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    geometry.setDrawRange(0, result.count);

    if (materialRef.current) {
      materialRef.current.size = pointSize;
    }
  });

  const basePositions = useMemo(() => new Float32Array(maxPoints * 3), [maxPoints]);
  const baseColors = useMemo(() => new Float32Array(maxPoints * 3), [maxPoints]);

  return (
    <points ref={pointsRef} visible={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={maxPoints} array={basePositions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={maxPoints} array={baseColors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        size={pointSize}
        vertexColors
        transparent
        opacity={0.9}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};
