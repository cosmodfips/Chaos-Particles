import { IASRProvider } from '../speech';
import { ASRProvider, ASRResult } from './types';

/**
 * 浏览器原生 ASR 适配器
 * 将旧的 IASRProvider 适配为新的 ASRProvider 接口
 */
export class BrowserASRAdapter implements ASRProvider {
  private provider: IASRProvider;
  private callback: ((result: ASRResult) => void) | null = null;

  constructor(provider: IASRProvider) {
    this.provider = provider;
  }

  init(): void {
    this.provider.init();
  }

  setCallback(callback: (result: ASRResult) => void): void {
    this.callback = callback;
    // 适配旧接口的 string 回调到新接口的 ASRResult
    this.provider.setCallback((text: string) => {
      if (this.callback) {
        this.callback({
          text,
          isFinal: true,
        });
      }
    });
  }

  async start(stream?: MediaStream, model?: string): Promise<void> {
    this.provider.start(stream, model);
  }

  stop(): void {
    this.provider.stop();
  }

  destroy(): void {
    this.provider.destroy();
    this.callback = null;
  }

  isSupported(): boolean {
    return this.provider.isSupported?.() ?? false;
  }
}
