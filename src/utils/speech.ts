/**
 * 语音识别 (ASR) 提供者接口
 * 无论是使用浏览器原生 API 还是第三方云服务 (如阿里云、科大讯飞、OpenAI Whisper)，
 * 都需要实现此接口，以便无缝对接到粒子系统中。
 */
export interface IASRProvider {
  /**
   * 初始化识别器
   */
  init(): Promise<void> | void;

  /**
   * 设置识别结果回调
   * @param callback 接收识别到的文本片段
   */
  setCallback(callback: (text: string) => void): void;

  /**
   * 开始监听/识别
   * @param stream 可选，当使用外部音频流（如 getDisplayMedia 系统音频）时传入
   * @param model 可选，动态传入云端大模型的具体模型名称 (如 FunAudioLLM/SenseVoiceSmall)
   */
  start(stream?: MediaStream, model?: string): void;

  /**
   * 停止监听/识别
   */
  stop(): void;

  /**
   * 销毁实例，释放资源
   */
  destroy(): void;

  /**
   * 检查是否支持该ASR服务
   */
  isSupported(): boolean;
}

/**
 * 浏览器原生的 Web Speech API 实现 (默认实现)
 */
export class NativeBrowserASRProvider implements IASRProvider {
  private recognition: any = null;
  private isListening = false;
  private onResultCallback: ((text: string) => void) | null = null;

  init() {
    if (this.recognition) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('当前浏览器不支持原生的 Web Speech API，建议接入外部 ASR 服务。');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'zh-CN';

    this.recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      const textToDisplay = finalTranscript || interimTranscript;
      
      if (textToDisplay && this.onResultCallback) {
        // 限制长度以防止挤爆粒子系统
        const limitedText = textToDisplay.length > 15 
          ? textToDisplay.substring(textToDisplay.length - 15) 
          : textToDisplay;
        
        this.onResultCallback(limitedText.trim());
      }
    };

    this.recognition.onerror = (event: any) => {
      console.error('语音识别错误 (Native ASR):', event.error);
      if (event.error === 'not-allowed') {
        this.stop();
      }
    };

    this.recognition.onend = () => {
      // 如果依然处于监听状态，则自动重启 (规避浏览器原生API的自动掐断机制)
      if (this.isListening && this.recognition) {
        try {
          this.recognition.start();
        } catch (e) {
          console.error('重启原生 ASR 失败', e);
        }
      }
    };
  }

  setCallback(callback: (text: string) => void) {
    this.onResultCallback = callback;
  }

  start(stream?: MediaStream, model?: string) {
    this.init();
    if (this.recognition && !this.isListening) {
      try {
        this.recognition.start();
        this.isListening = true;
      } catch (e) {
        console.error('启动原生 ASR 失败', e);
      }
    }
  }

  stop() {
    this.isListening = false;
    if (this.recognition) {
      this.recognition.stop();
    }
  }

  destroy() {
    this.stop();
    this.onResultCallback = null;
    this.recognition = null;
  }

  isSupported(): boolean {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    return !!SpeechRecognition;
  }
}

/**
 * 【外部 API 扩展】云端大模型系统音频 ASR 提供者
 * 用于接收 getDisplayMedia 获取的系统音频流，通过 WebSocket 发送给云端模型（如 OpenAI Whisper、科大讯飞等）
 */
export class CloudSystemAudioASRProvider implements IASRProvider {
  private ws: WebSocket | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private onResultCallback: ((text: string) => void) | null = null;
  private wsEndpoint: string;
  private apiKey: string;
  private isListening = false;

  constructor(endpoint: string, apiKey: string = '') {
    this.wsEndpoint = endpoint;
    this.apiKey = apiKey;
  }

  init() {
    // 初始化逻辑在 start 中动态进行，因为需要依赖传入的 MediaStream
  }

  setCallback(callback: (text: string) => void) {
    this.onResultCallback = callback;
  }

  start(stream?: MediaStream, modelName?: string) {
    if (!stream) {
      console.warn('CloudSystemAudioASRProvider 需要传入一个有效的 MediaStream');
      return;
    }
    
    this.isListening = true;
    try {
      // 将 API Key 和模型名称都尝试以参数形式拼接 (适用于某些支持在 URL 传参的平台)
      const tokenParam = this.apiKey ? `token=${this.apiKey}` : '';
      const modelParam = modelName ? `model=${encodeURIComponent(modelName)}` : '';
      
      const queryParams = [tokenParam, modelParam].filter(Boolean).join('&');
      const wsUrl = queryParams ? `${this.wsEndpoint}?${queryParams}` : this.wsEndpoint;
      
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = () => {
        console.log('🔗 已连接到云端大模型 ASR WebSocket:', wsUrl);
        
        // 硅基流动 / SenseVoice 等模型可能要求在第一帧发送一个 JSON 握手信息，这里预留发送逻辑
        if (modelName) {
          try {
             // this.ws?.send(JSON.stringify({ action: "start", model: modelName }));
          } catch (e) {}
        }
        
        // 使用 MediaRecorder 对系统音频流进行切片录制
        // 注: 如果你的大模型只接受纯 PCM 裸流 (16-bit 16kHz)，则需要改用 Web Audio API 的 AudioWorklet 提取
        this.mediaRecorder = new MediaRecorder(stream, {
          mimeType: 'audio/webm;codecs=opus' 
        });

        this.mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0 && this.ws && this.ws.readyState === WebSocket.OPEN) {
            // 将二进制音频切片实时发送给云端
            this.ws.send(event.data);
          }
        };

        // 每隔 200 毫秒切出一个数据块并发送
        this.mediaRecorder.start(200);
      };

      this.ws.onmessage = (event) => {
        try {
          // 假设云端返回 JSON 格式: { text: "你好", isFinal: false }
          const result = JSON.parse(event.data);
          if (result.text && this.onResultCallback) {
            let cleanText = result.text.trim();
            if (cleanText.length > 15) {
              cleanText = cleanText.substring(cleanText.length - 15);
            }
            this.onResultCallback(cleanText);
          }
        } catch (e) {
          // 如果返回的直接是纯文本字符串
          if (typeof event.data === 'string' && this.onResultCallback) {
            let cleanText = event.data.trim();
            if (cleanText.length > 15) {
              cleanText = cleanText.substring(cleanText.length - 15);
            }
            this.onResultCallback(cleanText);
          }
        }
      };

      this.ws.onerror = (error) => {
        console.error('云端 ASR WebSocket 错误:', error);
      };

    } catch (err) {
      console.error('启动云端系统音频 ASR 失败:', err);
    }
  }

  stop() {
    this.isListening = false;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    if (this.ws) {
      this.ws.close();
    }
    this.mediaRecorder = null;
    this.ws = null;
    console.log('🛑 云端系统音频 ASR 已停止');
  }

  destroy() {
    this.stop();
    this.onResultCallback = null;
  }

  isSupported(): boolean {
    return !!this.wsEndpoint && 'MediaRecorder' in window;
  }
}

// 暴露原生麦克风 ASR 实现
export const speechRecognizer: IASRProvider = new NativeBrowserASRProvider();

// 从环境变量读取云端大模型 WebSocket 地址和 API Key
const CLOUD_ASR_ENDPOINT = import.meta.env.VITE_CLOUD_ASR_WS_ENDPOINT || '';
const CLOUD_ASR_API_KEY = import.meta.env.VITE_CLOUD_ASR_API_KEY || '';

// 暴露云端系统音频 ASR 实现（请在项目根目录的 .env 文件中配置相关变量）
export const cloudSystemASR: IASRProvider = new CloudSystemAudioASRProvider(CLOUD_ASR_ENDPOINT, CLOUD_ASR_API_KEY);
