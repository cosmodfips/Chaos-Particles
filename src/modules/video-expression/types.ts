export type RenderMode = 'text' | 'video' | 'hybrid';

export interface VideoExpressionConfig {
  enabled: boolean;
  renderMode: RenderMode;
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
}

export interface FrameProcessResult {
  positions: Float32Array;
  colors: Float32Array;
  flow: Float32Array;
  count: number;
}
