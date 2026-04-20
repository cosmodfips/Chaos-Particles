import { ASRProvider, ASRResult } from './types';
import { AudioProcessor } from './audioProcessor';

/**
 * 硅基流动 ASR 提供者
 * 使用 REST API 进行语音识别
 * 支持流式识别和实时返回
 */
export class SiliconFlowASRProvider implements ASRProvider {
  private apiKey: string;
  private apiUrl: string;
  private model: string;
  private audioProcessor: AudioProcessor | null = null;
  private onResultCallback: ((result: ASRResult) => void) | null = null;
  private isListening = false;
  private abortController: AbortController | null = null;
  
  // 音频缓冲区
  private audioChunks: Int16Array[] = [];
  private processInterval: number | null = null;
  private lastText = '';

  constructor(
    apiKey: string,
    model: string = 'FunAudioLLM/SenseVoiceSmall'
  ) {
    this.apiKey = apiKey;
    this.model = model;
    // 硅基流动语音识别 API
    this.apiUrl = 'https://api.siliconflow.cn/v1/audio/transcriptions';
  }

  init(): void {
    // 初始化检查
    if (!this.apiKey) {
      console.warn('⚠️ 硅基流动 API Key 未设置');
    }
  }

  isSupported(): boolean {
    return !!this.apiKey && 'MediaRecorder' in window;
  }

  setCallback(callback: (result: ASRResult) => void): void {
    this.onResultCallback = callback;
  }

  async start(stream?: MediaStream, model?: string): Promise<void> {
    if (!stream) {
      throw new Error('SiliconFlowASRProvider 需要传入一个有效的 MediaStream');
    }

    if (!this.apiKey) {
      throw new Error('硅基流动 API Key 未配置，请在 .env 文件中设置 VITE_SILICON_FLOW_API_KEY');
    }

    if (model) {
      this.model = model;
    }

    this.isListening = true;
    this.lastText = '';
    this.audioChunks = [];

    try {
      // 初始化音频处理器
      this.audioProcessor = new AudioProcessor({
        targetSampleRate: 16000,
        frameSize: 1024,
        vadThreshold: 0.015,
        silenceTimeout: 1000,
      });

      await this.audioProcessor.init(stream);

      // 设置音频数据处理回调
      this.audioProcessor.start(
        (pcmData) => {
          // 收集音频数据
          this.audioChunks.push(pcmData);
        },
        (isSpeech) => {
          // VAD状态变化
          if (!isSpeech && this.audioChunks.length > 0) {
            // 静音时处理积累的音频
            this.processAudioBuffer();
          }
        }
      );

      // 定期处理音频（即使没有静音）
      this.processInterval = window.setInterval(() => {
        if (this.audioChunks.length > 30) { // 约2秒的音频
          this.processAudioBuffer();
        }
      }, 500);

      console.log('🎤 硅基流动 ASR 已启动，模型:', this.model);
    } catch (error) {
      console.error('启动硅基流动 ASR 失败:', error);
      this.stop();
      throw error;
    }
  }

  /**
   * 处理音频缓冲区
   */
  private async processAudioBuffer(): Promise<void> {
    if (this.audioChunks.length === 0 || !this.isListening) return;

    // 合并音频数据
    const totalLength = this.audioChunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const combinedAudio = new Int16Array(totalLength);
    let offset = 0;
    for (const chunk of this.audioChunks) {
      combinedAudio.set(chunk, offset);
      offset += chunk.length;
    }
    this.audioChunks = [];

    // 发送识别请求
    try {
      await this.sendRecognitionRequest(combinedAudio);
    } catch (error) {
      console.error('识别请求失败:', error);
    }
  }

  /**
   * 发送识别请求
   */
  private async sendRecognitionRequest(pcmData: Int16Array): Promise<void> {
    // 将 PCM 转换为 WAV 格式
    const wavBlob = this.pcmToWav(pcmData, 16000);

    const formData = new FormData();
    formData.append('file', wavBlob, 'audio.wav');
    formData.append('model', this.model);
    formData.append('language', 'zh');
    formData.append('response_format', 'json');

    this.abortController = new AbortController();

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: formData,
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API 请求失败: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      
      if (result.text) {
        const newText = result.text.trim();
        
        // 只返回新增的部分
        if (newText !== this.lastText) {
          const addedText = newText.startsWith(this.lastText)
            ? newText.slice(this.lastText.length)
            : newText;
          
          this.lastText = newText;

          if (this.onResultCallback) {
            this.onResultCallback({
              text: newText,
              isFinal: true,
              addedText: addedText,
              confidence: result.confidence || 0.9,
            });
          }
        }
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        return;
      }
      throw error;
    }
  }

  /**
   * PCM 数据转换为 WAV Blob
   */
  private pcmToWav(pcmData: Int16Array, sampleRate: number): Blob {
    const buffer = new ArrayBuffer(44 + pcmData.length * 2);
    const view = new DataView(buffer);

    // WAV 文件头
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + pcmData.length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, 1, true); // 单声道
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true); // 16位
    writeString(36, 'data');
    view.setUint32(40, pcmData.length * 2, true);

    // 写入PCM数据
    for (let i = 0; i < pcmData.length; i++) {
      view.setInt16(44 + i * 2, pcmData[i], true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  stop(): void {
    this.isListening = false;

    if (this.processInterval) {
      clearInterval(this.processInterval);
      this.processInterval = null;
    }

    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    if (this.audioProcessor) {
      this.audioProcessor.destroy();
      this.audioProcessor = null;
    }

    // 处理剩余音频
    if (this.audioChunks.length > 0) {
      this.processAudioBuffer();
    }

    console.log('🛑 硅基流动 ASR 已停止');
  }

  destroy(): void {
    this.stop();
    this.onResultCallback = null;
  }
}
