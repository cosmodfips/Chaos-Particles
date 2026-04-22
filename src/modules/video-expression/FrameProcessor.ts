import type { FrameProcessResult, RenderMode, VideoExpressionConfig } from './types';
import * as THREE from 'three';

export class FrameProcessor {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private luma: Float32Array;
  private smoothLuma: Float32Array;
  private prevLuma: Float32Array;
  private edges: Float32Array;
  private smoothEdges: Float32Array;
  private gradX: Float32Array;
  private gradY: Float32Array;
  private motion: Float32Array;
  private smoothMotion: Float32Array;
  private positions: Float32Array;
  private colors: Float32Array;
  private flow: Float32Array;
  private hasPrevFrame = false;
  private hasTemporalState = false;
  private brightThresholdEma = 0.45;
  private frameLeft = 0;
  private frameTop = 0;
  private frameRight = 0;
  private frameBottom = 0;
  private videoAspect = 1;
  private config: VideoExpressionConfig;

  constructor(config: VideoExpressionConfig) {
    this.config = config;
    this.canvas = document.createElement('canvas');
    this.canvas.width = config.sampleWidth;
    this.canvas.height = config.sampleHeight;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('无法初始化视频采样 Canvas');
    }
    this.ctx = ctx;

    const pixelCount = config.sampleWidth * config.sampleHeight;
    this.luma = new Float32Array(pixelCount);
    this.smoothLuma = new Float32Array(pixelCount);
    this.prevLuma = new Float32Array(pixelCount);
    this.edges = new Float32Array(pixelCount);
    this.smoothEdges = new Float32Array(pixelCount);
    this.gradX = new Float32Array(pixelCount);
    this.gradY = new Float32Array(pixelCount);
    this.motion = new Float32Array(pixelCount);
    this.smoothMotion = new Float32Array(pixelCount);
    this.positions = new Float32Array(config.maxPoints * 3);
    this.colors = new Float32Array(config.maxPoints * 3);
    this.flow = new Float32Array(config.maxPoints * 2);
  }

  updateConfig(config: VideoExpressionConfig): void {
    const resized =
      config.sampleWidth !== this.config.sampleWidth || config.sampleHeight !== this.config.sampleHeight;
    const maxPointsChanged = config.maxPoints !== this.config.maxPoints;

    this.config = config;

    if (resized) {
      this.canvas.width = config.sampleWidth;
      this.canvas.height = config.sampleHeight;
      const pixelCount = config.sampleWidth * config.sampleHeight;
      this.luma = new Float32Array(pixelCount);
      this.smoothLuma = new Float32Array(pixelCount);
      this.prevLuma = new Float32Array(pixelCount);
      this.edges = new Float32Array(pixelCount);
      this.smoothEdges = new Float32Array(pixelCount);
      this.gradX = new Float32Array(pixelCount);
      this.gradY = new Float32Array(pixelCount);
      this.motion = new Float32Array(pixelCount);
      this.smoothMotion = new Float32Array(pixelCount);
      this.hasPrevFrame = false;
      this.hasTemporalState = false;
    }

    if (maxPointsChanged) {
      this.positions = new Float32Array(config.maxPoints * 3);
      this.colors = new Float32Array(config.maxPoints * 3);
      this.flow = new Float32Array(config.maxPoints * 2);
    }
  }

  process(video: HTMLVideoElement, renderMode: RenderMode): FrameProcessResult {
    if (renderMode === 'text') {
      return { positions: this.positions, colors: this.colors, flow: this.flow, count: 0 };
    }

    const width = this.config.sampleWidth;
    const height = this.config.sampleHeight;
    const pixelCount = width * height;

    this.drawVideoContain(video, width, height);
    const imageData = this.ctx.getImageData(0, 0, width, height).data;

    let mean = 0;
    let validCount = 0;
    const histogram = new Uint32Array(256);
    for (let i = 0; i < pixelCount; i++) {
      const x = i % width;
      const y = Math.floor(i / width);
      if (x < this.frameLeft || x >= this.frameRight || y < this.frameTop || y >= this.frameBottom) {
        this.luma[i] = 0;
        continue;
      }
      const idx = i * 4;
      const r = imageData[idx] / 255;
      const g = imageData[idx + 1] / 255;
      const b = imageData[idx + 2] / 255;
      const luma = Math.pow(0.2126 * r + 0.7152 * g + 0.0722 * b, 1.15);
      this.luma[i] = luma;
      mean += luma;
      validCount++;
      const h = Math.min(255, Math.max(0, Math.floor(luma * 255)));
      histogram[h]++;
    }
    mean /= Math.max(1, validCount);

    let variance = 0;
    for (let i = 0; i < pixelCount; i++) {
      const d = this.luma[i] - mean;
      variance += d * d;
    }
    let blackPoint = 0.0;
    let whitePoint = 1.0;
    if (validCount > 0) {
      const lowTarget = Math.floor(validCount * 0.04);
      const highTarget = Math.floor(validCount * 0.92);
      let running = 0;
      let lowBin = 0;
      let highBin = 255;
      for (let i = 0; i < 256; i++) {
        running += histogram[i];
        if (running >= lowTarget) {
          lowBin = i;
          break;
        }
      }
      running = 0;
      for (let i = 0; i < 256; i++) {
        running += histogram[i];
        if (running >= highTarget) {
          highBin = i;
          break;
        }
      }
      blackPoint = lowBin / 255;
      whitePoint = Math.max(blackPoint + 0.08, highBin / 255);
    }

    const levelRange = Math.max(1e-4, whitePoint - blackPoint);
    const targetThreshold = THREE.MathUtils.clamp(0.42 + this.config.lumaThresholdShift * 0.85, 0.06, 0.88);
    for (let i = 0; i < pixelCount; i++) {
      const x = i % width;
      const y = Math.floor(i / width);
      if (x < this.frameLeft || x >= this.frameRight || y < this.frameTop || y >= this.frameBottom) {
        this.luma[i] = 0;
        continue;
      }
      const leveled = THREE.MathUtils.clamp((this.luma[i] - blackPoint) / levelRange, 0, 1);
      this.luma[i] = Math.pow(leveled, 0.9);
    }

    const smoothing = THREE.MathUtils.clamp(this.config.temporalSmoothing, 0, 0.95);
    const fresh = 1 - smoothing;
    if (!this.hasTemporalState || smoothing <= 0.001) {
      this.smoothLuma.set(this.luma);
      this.brightThresholdEma = targetThreshold;
      this.hasTemporalState = true;
    } else {
      for (let i = 0; i < pixelCount; i++) {
        this.smoothLuma[i] = this.smoothLuma[i] * smoothing + this.luma[i] * fresh;
      }
      this.brightThresholdEma = this.brightThresholdEma * smoothing + targetThreshold * fresh;
    }
    const binaryThreshold = this.brightThresholdEma;

    const step = Math.max(1, this.config.sampleStep);
    const aspect = this.videoAspect;
    const scaleY = 4.6;
    const scaleX = scaleY * aspect;
    const depthScale = 0.18;
    const binSize = Math.max(2, step * 2);
    const binsX = Math.ceil(width / binSize);
    const binsY = Math.ceil(height / binSize);
    const binCount = binsX * binsY;
    const topK = 6;
    const topIndexByBin = new Int32Array(binCount * topK);
    const topScoreByBin = new Float32Array(binCount * topK);
    const bestLumaIndexByBin = new Int32Array(binCount);
    const bestLumaByBin = new Float32Array(binCount);
    const blockSampleCount = new Uint16Array(binCount);
    const blockBrightCount = new Uint16Array(binCount);
    topIndexByBin.fill(-1);
    bestLumaIndexByBin.fill(-1);
    const fallbackThreshold = Math.max(0.12, binaryThreshold * 0.72);

    for (let y = this.frameTop; y < this.frameBottom; y += step) {
      for (let x = this.frameLeft; x < this.frameRight; x += step) {
        const i = y * width + x;
        const luma = this.smoothLuma[i];
        const bx = Math.min(binsX - 1, Math.floor(x / binSize));
        const by = Math.min(binsY - 1, Math.floor(y / binSize));
        const b = by * binsX + bx;
        blockSampleCount[b]++;
        if (luma > bestLumaByBin[b]) {
          bestLumaByBin[b] = luma;
          bestLumaIndexByBin[b] = i;
        }
        if (luma < binaryThreshold) continue;
        blockBrightCount[b]++;

        const base = b * topK;
        if (luma <= topScoreByBin[base + topK - 1]) continue;
        for (let k = 0; k < topK; k++) {
          if (luma > topScoreByBin[base + k]) {
            for (let m = topK - 1; m > k; m--) {
              topScoreByBin[base + m] = topScoreByBin[base + m - 1];
              topIndexByBin[base + m] = topIndexByBin[base + m - 1];
            }
            topScoreByBin[base + k] = luma;
            topIndexByBin[base + k] = i;
            break;
          }
        }
      }
    }

    const candidates: Array<{ index: number; score: number }> = [];
    for (let b = 0; b < binCount; b++) {
      const samples = blockSampleCount[b];
      if (samples === 0) continue;
      const brightRatio = blockBrightCount[b] / samples;
      const hasFallback = brightRatio <= 0 && bestLumaByBin[b] >= fallbackThreshold;
      const quota = brightRatio <= 0
        ? (hasFallback ? 1 : 0)
        : Math.max(1, Math.min(topK, Math.ceil(brightRatio * topK)));
      if (quota <= 0) continue;
      const base = b * topK;
      let added = 0;
      for (let k = 0; k < quota; k++) {
        const index = topIndexByBin[base + k];
        if (index === -1) continue;
        const score = topScoreByBin[base + k];
        candidates.push({ index, score });
        added++;
      }
      if (added === 0 && hasFallback) {
        const index = bestLumaIndexByBin[b];
        if (index !== -1) {
          candidates.push({ index, score: bestLumaByBin[b] });
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score);

    let count = 0;
    const keepCount = Math.min(this.config.maxPoints, candidates.length);
    for (let n = 0; n < keepCount; n++) {
      const i = candidates[n].index;
      const x = i % width;
      const y = Math.floor(i / width);
      const luma = this.smoothLuma[i];

      const nx = ((x - this.frameLeft) / Math.max(1, this.frameRight - this.frameLeft - 1)) * 2 - 1;
      const ny = 1 - ((y - this.frameTop) / Math.max(1, this.frameBottom - this.frameTop - 1)) * 2;
      const jitter = (this.stableNoise(x, y) - 0.5) * 0.006;
      const tone = THREE.MathUtils.clamp((luma - binaryThreshold) / Math.max(1e-6, 1 - binaryThreshold), 0, 1);
      const depth = tone * depthScale;

      const p = count * 3;
      this.positions[p] = nx * scaleX + jitter;
      this.positions[p + 1] = ny * scaleY + jitter;
      this.positions[p + 2] = depth;

      const f = count * 2;
      this.flow[f] = 0;
      this.flow[f + 1] = 0;

      const idx = i * 4;
      const rawR = imageData[idx] / 255;
      const rawG = imageData[idx + 1] / 255;
      const rawB = imageData[idx + 2] / 255;
      const toneGlow = 0.22 + tone * 0.72;
      const gamma = 0.92;
      this.colors[p] = Math.min(1, Math.pow(rawR, gamma) * toneGlow);
      this.colors[p + 1] = Math.min(1, Math.pow(rawG, gamma) * toneGlow);
      this.colors[p + 2] = Math.min(1, Math.pow(rawB, gamma) * toneGlow);

      count++;
    }

    this.prevLuma.set(this.luma);
    this.hasPrevFrame = true;
    return {
      positions: this.positions,
      colors: this.colors,
      flow: this.flow,
      count,
    };
  }

  private drawVideoContain(video: HTMLVideoElement, targetWidth: number, targetHeight: number): void {
    const vw = Math.max(1, video.videoWidth || targetWidth);
    const vh = Math.max(1, video.videoHeight || targetHeight);
    const srcAspect = vw / vh;
    const dstAspect = targetWidth / targetHeight;
    this.videoAspect = srcAspect;

    let drawWidth = targetWidth;
    let drawHeight = targetHeight;
    let drawX = 0;
    let drawY = 0;

    if (srcAspect > dstAspect) {
      drawWidth = targetWidth;
      drawHeight = Math.max(1, Math.round(targetWidth / srcAspect));
      drawY = Math.floor((targetHeight - drawHeight) * 0.5);
    } else {
      drawHeight = targetHeight;
      drawWidth = Math.max(1, Math.round(targetHeight * srcAspect));
      drawX = Math.floor((targetWidth - drawWidth) * 0.5);
    }

    this.frameLeft = drawX;
    this.frameTop = drawY;
    this.frameRight = drawX + drawWidth;
    this.frameBottom = drawY + drawHeight;

    this.ctx.fillStyle = 'black';
    this.ctx.fillRect(0, 0, targetWidth, targetHeight);
    this.ctx.drawImage(video, drawX, drawY, drawWidth, drawHeight);
  }

  private stableNoise(x: number, y: number): number {
    let n = (x * 374761393 + y * 668265263) ^ (x * y * 1274126177);
    n = (n ^ (n >>> 13)) * 1274126177;
    n ^= n >>> 16;
    return (n >>> 0) / 4294967295;
  }
}
