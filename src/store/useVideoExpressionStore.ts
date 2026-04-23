import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface VideoExpressionState {
  enabled: boolean;
  sourceType: 'screen' | 'local';
  processingMode: 'baseline' | 'gpu_assist';
  localVideoUrl: string;
  sampleWidth: number;
  sampleHeight: number;
  sampleStep: number;
  brightBias: number;
  lumaThresholdShift: number;
  edgeThreshold: number;
  motionThreshold: number;
  temporalSmoothing: number;
  flowStrength: number;
  pointSize: number;
  maxPoints: number;
  shaderLayerCount: number;
  shaderDeflectionDistance: number;
  shaderParticipation: number;
  shaderDepthSpacing: number;
  shaderRotationOffset: number;
  setEnabled: (enabled: boolean) => void;
  setSourceType: (sourceType: 'screen' | 'local') => void;
  setProcessingMode: (mode: 'baseline' | 'gpu_assist') => void;
  setLocalVideoUrl: (url: string) => void;
  setSampleSize: (width: number, height: number) => void;
  setSampleStep: (step: number) => void;
  setBrightBias: (bias: number) => void;
  setLumaThresholdShift: (value: number) => void;
  setEdgeThreshold: (threshold: number) => void;
  setMotionThreshold: (threshold: number) => void;
  setTemporalSmoothing: (value: number) => void;
  setFlowStrength: (value: number) => void;
  setPointSize: (size: number) => void;
  setMaxPoints: (count: number) => void;
  setShaderLayerCount: (count: number) => void;
  setShaderDeflectionDistance: (distance: number) => void;
  setShaderParticipation: (ratio: number) => void;
  setShaderDepthSpacing: (spacing: number) => void;
  setShaderRotationOffset: (degrees: number) => void;
  applyTonePreset: (preset: 'low' | 'medium' | 'high') => void;
}

export const useVideoExpressionStore = create<VideoExpressionState>()(
  persist(
    (set) => ({
      enabled: false,
      sourceType: 'screen',
      processingMode: 'baseline',
      localVideoUrl: '',
      sampleWidth: 600,
      sampleHeight: 300,
      sampleStep: 2,
      brightBias: 0.12,
      lumaThresholdShift: -0.06,
      edgeThreshold: 0.2,
      motionThreshold: 0.08,
      temporalSmoothing: 0.72,
      flowStrength: 1.4,
      pointSize: 0.06,
      maxPoints: 120000,
      shaderLayerCount: 2,
      shaderDeflectionDistance: 1.0,
      shaderParticipation: 0.58,
      shaderDepthSpacing: 0.2,
      shaderRotationOffset: 0,
      setEnabled: (enabled) => set({ enabled }),
      setSourceType: (sourceType) => set({ sourceType }),
      setProcessingMode: (processingMode) => set({ processingMode }),
      setLocalVideoUrl: (localVideoUrl) => set({ localVideoUrl }),
      setSampleSize: (sampleWidth, sampleHeight) => set({ sampleWidth, sampleHeight }),
      setSampleStep: (sampleStep) => set({ sampleStep }),
      setBrightBias: (brightBias) => set({ brightBias }),
      setLumaThresholdShift: (lumaThresholdShift) => set({ lumaThresholdShift }),
      setEdgeThreshold: (edgeThreshold) => set({ edgeThreshold }),
      setMotionThreshold: (motionThreshold) => set({ motionThreshold }),
      setTemporalSmoothing: (temporalSmoothing) => set({ temporalSmoothing }),
      setFlowStrength: (flowStrength) => set({ flowStrength }),
      setPointSize: (pointSize) => set({ pointSize }),
      setMaxPoints: (maxPoints) => set({ maxPoints }),
      setShaderLayerCount: (shaderLayerCount) =>
        set({ shaderLayerCount: Math.min(8, Math.max(1, Math.round(shaderLayerCount))) }),
      setShaderDeflectionDistance: (shaderDeflectionDistance) =>
        set({ shaderDeflectionDistance: Math.min(3, Math.max(0, shaderDeflectionDistance)) }),
      setShaderParticipation: (shaderParticipation) =>
        set({ shaderParticipation: Math.min(1, Math.max(0, shaderParticipation)) }),
      setShaderDepthSpacing: (shaderDepthSpacing) =>
        set({ shaderDepthSpacing: Math.min(0.8, Math.max(0, shaderDepthSpacing)) }),
      setShaderRotationOffset: (shaderRotationOffset) =>
        set({ shaderRotationOffset: Math.min(180, Math.max(-180, shaderRotationOffset)) }),
      applyTonePreset: (preset) =>
        set(() => {
          if (preset === 'low') {
            return {
              brightBias: 0.24,
              lumaThresholdShift: -0.16,
              edgeThreshold: 0.28,
              motionThreshold: 0.14,
              temporalSmoothing: 0.82,
              flowStrength: 1.5,
              sampleStep: 2,
            };
          }
          if (preset === 'high') {
            return {
              brightBias: 0.08,
              lumaThresholdShift: -0.02,
              edgeThreshold: 0.12,
              motionThreshold: 0.06,
              temporalSmoothing: 0.6,
              flowStrength: 2.25,
              sampleStep: 1,
            };
          }
          return {
            brightBias: 0.14,
            lumaThresholdShift: -0.08,
            edgeThreshold: 0.2,
            motionThreshold: 0.1,
            temporalSmoothing: 0.72,
            flowStrength: 1.9,
            sampleStep: 2,
          };
        }),
    }),
    {
      name: 'video-expression-config',
      version: 3,
      migrate: (persistedState: unknown, version: number) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        const state = persistedState as Partial<VideoExpressionState>;
        const nextState: Partial<VideoExpressionState> = { ...state };
        if (version < 2 && state.sampleWidth === 200 && state.sampleHeight === 100) {
          nextState.sampleWidth = 600;
          nextState.sampleHeight = 300;
        }
        if (version < 3) {
          nextState.shaderLayerCount = typeof state.shaderLayerCount === 'number' ? state.shaderLayerCount : 2;
          nextState.shaderDeflectionDistance =
            typeof state.shaderDeflectionDistance === 'number' ? state.shaderDeflectionDistance : 1.0;
          nextState.shaderParticipation =
            typeof state.shaderParticipation === 'number' ? state.shaderParticipation : 0.58;
          nextState.shaderDepthSpacing =
            typeof state.shaderDepthSpacing === 'number' ? state.shaderDepthSpacing : 0.2;
          nextState.shaderRotationOffset =
            typeof state.shaderRotationOffset === 'number' ? state.shaderRotationOffset : 0;
        }
        return nextState;
      },
    }
  )
);
