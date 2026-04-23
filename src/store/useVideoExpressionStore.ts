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
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        const state = persistedState as Partial<VideoExpressionState>;
        if (version < 2 && state.sampleWidth === 200 && state.sampleHeight === 100) {
          return {
            ...state,
            sampleWidth: 600,
            sampleHeight: 300,
          };
        }
        return state;
      },
    }
  )
);
