/**
 * ASR 类型定义
 */

export interface ASRResult {
  text: string;
  isFinal: boolean;
  addedText?: string;
  confidence?: number;
}

export interface ASRProvider {
  init(): Promise<void> | void;
  setCallback(callback: (result: ASRResult) => void): void;
  start(stream?: MediaStream, model?: string): Promise<void>;
  stop(): void;
  destroy(): void;
  isSupported(): boolean;
}

export interface AudioProcessorConfig {
  targetSampleRate: number;
  frameSize: number;
  vadThreshold: number;
  silenceTimeout: number;
}

export const DEFAULT_AUDIO_CONFIG: AudioProcessorConfig = {
  targetSampleRate: 16000,
  frameSize: 1024,
  vadThreshold: 0.01,
  silenceTimeout: 1500,
};
