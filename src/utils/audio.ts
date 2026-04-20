export class AudioAnalyzer {
  private audioContext: AudioContext | null = null;
  private analyzer: AnalyserNode | null = null;
  private dataArray: Uint8Array | null = null;
  private stream: MediaStream | null = null;

  async initMic() {
    this.destroy(); // Clear any existing stream
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyzer = this.audioContext.createAnalyser();
      this.analyzer.fftSize = 512;
      this.analyzer.smoothingTimeConstant = 0.8;
      
      const source = this.audioContext.createMediaStreamSource(this.stream);
      source.connect(this.analyzer);
      
      this.dataArray = new Uint8Array(this.analyzer.frequencyBinCount);
    } catch (err) {
      console.error('Failed to initialize microphone', err);
      throw err;
    }
  }

  async initSystem() {
    this.destroy(); // Clear any existing stream
    try {
      // getDisplayMedia is used to capture screen and system audio
      this.stream = await navigator.mediaDevices.getDisplayMedia({
        video: true, // Most browsers require video to be true to prompt the screen share dialog
        audio: true
      });
      
      const audioTracks = this.stream.getAudioTracks();
      if (audioTracks.length === 0) {
        this.destroy();
        throw new Error('未检测到音频轨道，请确保在分享时勾选了"共享系统音频"或"分享标签页音频"');
      }

      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyzer = this.audioContext.createAnalyser();
      this.analyzer.fftSize = 512;
      this.analyzer.smoothingTimeConstant = 0.8;
      
      const source = this.audioContext.createMediaStreamSource(this.stream);
      source.connect(this.analyzer);
      
      this.dataArray = new Uint8Array(this.analyzer.frequencyBinCount);
    } catch (err) {
      console.error('Failed to initialize system audio', err);
      throw err;
    }
  }

  getFrequencyData() {
    if (!this.analyzer || !this.dataArray) return 0;
    this.analyzer.getByteFrequencyData(this.dataArray);
    
    // Calculate average volume / energy
    let sum = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      sum += this.dataArray[i];
    }
    return sum / this.dataArray.length;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  destroy() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
    this.analyzer = null;
    this.audioContext = null;
    this.dataArray = null;
  }
}

export const audioAnalyzer = new AudioAnalyzer();
