/**
 * 文本转语音 (TTS) 提供者接口
 * 用于解耦底层的语音合成实现，方便随时切换为阿里云、微软 Azure、OpenAI 等外部 TTS 服务
 */
export interface ITTSProvider {
  /**
   * 将文本转换为语音并播放
   * @param text 需要朗读的文本
   * @param lang 语言代码，默认为 zh-CN
   */
  speak(text: string, lang?: string): void;
  
  /**
   * 停止当前正在播放的语音
   */
  stop(): void;
}

/**
 * 浏览器原生的 Web Speech Synthesis API 实现 (默认实现)
 */
export class NativeBrowserTTSProvider implements ITTSProvider {
  private synth: SpeechSynthesis;
  
  constructor() {
    this.synth = window.speechSynthesis;
  }

  speak(text: string, lang: string = 'zh-CN') {
    if (!this.synth) {
      console.warn('当前浏览器不支持原生的 Web Speech Synthesis API，建议接入外部 TTS 服务。');
      return;
    }
    
    // 停止当前可能正在播放的语音
    this.synth.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9; // 稍微放慢语速以增强科幻感
    utterance.pitch = 0.8; // 稍微压低音调
    
    this.synth.speak(utterance);
  }

  stop() {
    if (this.synth) {
      this.synth.cancel();
    }
  }
}

/**
 * 【扩展预留】外部 REST API TTS 提供者示例 (如调用云端接口获取音频流并播放)
 * 使用时，只需将 export const tts = new ExternalApiTTSProvider('https://your-tts-api.com/synthesize') 即可
 */
export class ExternalApiTTSProvider implements ITTSProvider {
  private endpoint: string;
  private currentAudio: HTMLAudioElement | null = null;

  constructor(endpoint: string) {
    this.endpoint = endpoint;
  }

  async speak(text: string, lang: string = 'zh-CN') {
    this.stop();
    console.log(`Sending text to external TTS API (${this.endpoint}):`, text);
    
    try {
      // 示例: 调用外部 API 获取音频流 (Blob 或 URL)
      // const response = await fetch(this.endpoint, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ text, lang })
      // });
      // const audioBlob = await response.blob();
      // const audioUrl = URL.createObjectURL(audioBlob);
      
      // 模拟外部音频播放
      // this.currentAudio = new Audio(audioUrl);
      // this.currentAudio.play();
    } catch (error) {
      console.error('External TTS API failed:', error);
    }
  }

  stop() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
  }
}

// 默认暴露出原生实现，用户可通过修改这里的实例化逻辑无缝切换为外部 API
export const tts: ITTSProvider = new NativeBrowserTTSProvider();
