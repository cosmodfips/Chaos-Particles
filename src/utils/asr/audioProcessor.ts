import { AudioProcessorConfig, DEFAULT_AUDIO_CONFIG } from './types';

/**
 * 音频预处理器
 * 负责：重采样、VAD检测、格式转换
 */
export class AudioProcessor {
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private config: AudioProcessorConfig;
  
  private isRecording = false;
  private silenceStartTime: number | null = null;
  private audioBuffer: Float32Array[] = [];
  
  private onAudioData: ((pcmData: Int16Array) => void) | null = null;
  private onVADChange: ((isSpeech: boolean) => void) | null = null;

  constructor(config: Partial<AudioProcessorConfig> = {}) {
    this.config = { ...DEFAULT_AUDIO_CONFIG, ...config };
  }

  /**
   * 初始化音频处理
   */
  async init(stream: MediaStream): Promise<void> {
    try {
      // 创建音频上下文
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: this.config.targetSampleRate,
      });

      // 等待上下文就绪
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // 创建音频源
      this.sourceNode = this.audioContext.createMediaStreamSource(stream);
      
      // 创建分析器用于VAD
      this.analyserNode = this.audioContext.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.3;
      
      // 创建处理器节点
      this.processorNode = this.audioContext.createScriptProcessor(
        this.config.frameSize,
        1,
        1
      );

      // 连接节点
      this.sourceNode.connect(this.analyserNode);
      this.analyserNode.connect(this.processorNode);
      this.processorNode.connect(this.audioContext.destination);

      // 处理音频数据
      this.processorNode.onaudioprocess = (e) => {
        if (!this.isRecording) return;

        const inputData = e.inputBuffer.getChannelData(0);
        
        // VAD检测
        const isSpeech = this.detectSpeech();
        
        if (isSpeech) {
          this.silenceStartTime = null;
          // 转换为16位PCM
          const pcmData = this.floatTo16BitPCM(inputData);
          if (this.onAudioData) {
            this.onAudioData(pcmData);
          }
        } else {
          // 检测静音超时
          if (this.silenceStartTime === null) {
            this.silenceStartTime = Date.now();
          } else if (Date.now() - this.silenceStartTime > this.config.silenceTimeout) {
            // 静音超时，可以发送分段标记
          }
        }

        if (this.onVADChange) {
          this.onVADChange(isSpeech);
        }
      };

      console.log('🎤 音频处理器初始化完成');
    } catch (error) {
      console.error('音频处理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * VAD检测 - 基于音量阈值
   */
  private detectSpeech(): boolean {
    if (!this.analyserNode) return false;

    const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.analyserNode.getByteFrequencyData(dataArray);

    // 计算平均音量
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const average = sum / dataArray.length / 255;

    return average > this.config.vadThreshold;
  }

  /**
   * Float32 转 Int16 PCM
   */
  private floatTo16BitPCM(input: Float32Array): Int16Array {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return output;
  }

  /**
   * 开始处理
   */
  start(
    onAudioData: (pcmData: Int16Array) => void,
    onVADChange?: (isSpeech: boolean) => void
  ): void {
    this.onAudioData = onAudioData;
    this.onVADChange = onVADChange || null;
    this.isRecording = true;
    this.silenceStartTime = null;
    console.log('🎤 音频处理开始');
  }

  /**
   * 停止处理
   */
  stop(): void {
    this.isRecording = false;
    this.onAudioData = null;
    this.onVADChange = null;
    console.log('🛑 音频处理停止');
  }

  /**
   * 销毁资源
   */
  destroy(): void {
    this.stop();
    
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    
    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }
    
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}
