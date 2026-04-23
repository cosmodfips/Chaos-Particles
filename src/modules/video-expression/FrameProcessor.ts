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
    const detailStep = 1;
    const fillStep = Math.max(2, step);
    const aspect = this.videoAspect;
    const scaleY = 4.6;
    const scaleX = scaleY * aspect;
    const depthScale = 0.18;
    const binSize = Math.max(2, Math.floor(Math.max(step, 1) * 1.5));
    const binsX = Math.ceil(width / binSize);
    const binsY = Math.ceil(height / binSize);
    const binCount = binsX * binsY;
    const topKBright = 8;
    const topKEdge = 7;
    const topKContour = 7;
    const topKDark = 6;
    const edgeThreshold = THREE.MathUtils.clamp(
      Math.max(0.05, binaryThreshold * (0.22 + this.config.edgeThreshold * 0.78)),
      0.05,
      0.92
    );
    const contourThreshold = THREE.MathUtils.clamp(edgeThreshold * 0.62, 0.03, 0.56);
    const darkThreshold = Math.max(0.08, binaryThreshold * 0.82);
    const fallbackThreshold = Math.max(0.12, binaryThreshold * 0.72);

    const topBrightIndexByBin = new Int32Array(binCount * topKBright);
    const topBrightScoreByBin = new Float32Array(binCount * topKBright);
    const topEdgeIndexByBin = new Int32Array(binCount * topKEdge);
    const topEdgeScoreByBin = new Float32Array(binCount * topKEdge);
    const topContourIndexByBin = new Int32Array(binCount * topKContour);
    const topContourScoreByBin = new Float32Array(binCount * topKContour);
    const topDarkIndexByBin = new Int32Array(binCount * topKDark);
    const topDarkScoreByBin = new Float32Array(binCount * topKDark);

    const bestLumaIndexByBin = new Int32Array(binCount);
    const bestLumaByBin = new Float32Array(binCount);
    const blockSampleCount = new Uint16Array(binCount);
    const blockBrightCount = new Uint16Array(binCount);
    const blockEdgeCount = new Uint16Array(binCount);
    const blockContourCount = new Uint16Array(binCount);
    const blockDarkCount = new Uint16Array(binCount);

    topBrightIndexByBin.fill(-1);
    topEdgeIndexByBin.fill(-1);
    topContourIndexByBin.fill(-1);
    topDarkIndexByBin.fill(-1);
    bestLumaIndexByBin.fill(-1);

    const insertTopK = (
      score: number,
      index: number,
      scoreArray: Float32Array,
      indexArray: Int32Array,
      base: number,
      topK: number
    ): void => {
      if (score <= scoreArray[base + topK - 1]) return;
      for (let k = 0; k < topK; k++) {
        if (score > scoreArray[base + k]) {
          for (let m = topK - 1; m > k; m--) {
            scoreArray[base + m] = scoreArray[base + m - 1];
            indexArray[base + m] = indexArray[base + m - 1];
          }
          scoreArray[base + k] = score;
          indexArray[base + k] = index;
          break;
        }
      }
    };

    const scanPass = (passStep: number, offsetX: number, offsetY: number): void => {
      for (let y = this.frameTop + offsetY; y < this.frameBottom; y += passStep) {
        for (let x = this.frameLeft + offsetX; x < this.frameRight; x += passStep) {
          const i = y * width + x;
          const luma = this.smoothLuma[i];
          const bx = Math.min(binsX - 1, Math.floor(x / binSize));
          const by = Math.min(binsY - 1, Math.floor(y / binSize));
          const b = by * binsX + bx;
          const baseBright = b * topKBright;
          const baseEdge = b * topKEdge;
          const baseContour = b * topKContour;
          const baseDark = b * topKDark;

          blockSampleCount[b]++;

          if (luma > bestLumaByBin[b]) {
            bestLumaByBin[b] = luma;
            bestLumaIndexByBin[b] = i;
          }

          const left = Math.max(this.frameLeft, x - 1);
          const right = Math.min(this.frameRight - 1, x + 1);
          const up = Math.max(this.frameTop, y - 1);
          const down = Math.min(this.frameBottom - 1, y + 1);
          const gx = Math.abs(this.smoothLuma[y * width + right] - this.smoothLuma[y * width + left]);
          const gy = Math.abs(this.smoothLuma[down * width + x] - this.smoothLuma[up * width + x]);
          const gradient = Math.min(1, (gx + gy) * 1.25);
          const compressedEdge = THREE.MathUtils.smoothstep(gradient, contourThreshold, 1.0);
          const contourScore = Math.pow(compressedEdge, 1.55);

          if (gradient >= edgeThreshold) {
            blockEdgeCount[b]++;
            insertTopK(gradient, i, topEdgeScoreByBin, topEdgeIndexByBin, baseEdge, topKEdge);
          } else if (contourScore >= 0.08) {
            blockContourCount[b]++;
            insertTopK(contourScore, i, topContourScoreByBin, topContourIndexByBin, baseContour, topKContour);
          }

          if (luma >= binaryThreshold) {
            blockBrightCount[b]++;
            insertTopK(luma, i, topBrightScoreByBin, topBrightIndexByBin, baseBright, topKBright);
          } else if (luma >= darkThreshold) {
            blockDarkCount[b]++;
            const darkScore = 1 - luma;
            insertTopK(darkScore, i, topDarkScoreByBin, topDarkIndexByBin, baseDark, topKDark);
          }
        }
      }
    };

    // 双通道采样：细节通道覆盖全像素、填充通道补中频区域
    scanPass(detailStep, 0, 0);
    scanPass(fillStep, Math.floor(fillStep / 2), Math.floor(fillStep / 2));

    type LayerType = 'edge' | 'contour' | 'bright' | 'dark';
    type LayerCandidate = { index: number; score: number; layer: LayerType; stack: number };
    const edgeCandidates: LayerCandidate[] = [];
    const contourCandidates: LayerCandidate[] = [];
    const brightCandidates: LayerCandidate[] = [];
    const darkCandidates: LayerCandidate[] = [];

    for (let b = 0; b < binCount; b++) {
      const samples = blockSampleCount[b];
      if (samples === 0) continue;

      const edgeRatio = blockEdgeCount[b] / samples;
      const contourRatio = blockContourCount[b] / samples;
      const brightRatio = blockBrightCount[b] / samples;
      const darkRatio = blockDarkCount[b] / samples;

      const edgeQuota =
        edgeRatio <= 0 ? 0 : Math.max(1, Math.min(topKEdge, Math.ceil(edgeRatio * topKEdge * 1.6)));
      const contourQuota =
        contourRatio <= 0 ? 0 : Math.max(1, Math.min(topKContour, Math.ceil(contourRatio * topKContour * 1.45)));
      const brightQuota =
        brightRatio <= 0 ? 0 : Math.max(1, Math.min(topKBright, Math.ceil(brightRatio * topKBright * 1.35)));
      const darkQuota =
        darkRatio <= 0 ? 0 : Math.max(1, Math.min(topKDark, Math.ceil(darkRatio * topKDark * 1.1)));

      const edgeBase = b * topKEdge;
      for (let k = 0; k < edgeQuota; k++) {
        const index = topEdgeIndexByBin[edgeBase + k];
        if (index === -1) continue;
        edgeCandidates.push({ index, score: topEdgeScoreByBin[edgeBase + k], layer: 'edge', stack: 0 });
      }

      const contourBase = b * topKContour;
      for (let k = 0; k < contourQuota; k++) {
        const index = topContourIndexByBin[contourBase + k];
        if (index === -1) continue;
        contourCandidates.push({ index, score: topContourScoreByBin[contourBase + k], layer: 'contour', stack: 0 });
      }

      const brightBase = b * topKBright;
      let brightAdded = 0;
      for (let k = 0; k < brightQuota; k++) {
        const index = topBrightIndexByBin[brightBase + k];
        if (index === -1) continue;
        brightCandidates.push({ index, score: topBrightScoreByBin[brightBase + k], layer: 'bright', stack: 0 });
        brightAdded++;
      }
      if (brightAdded === 0 && bestLumaByBin[b] >= fallbackThreshold && bestLumaIndexByBin[b] !== -1) {
        brightCandidates.push({ index: bestLumaIndexByBin[b], score: bestLumaByBin[b], layer: 'bright', stack: 0 });
      }

      const darkBase = b * topKDark;
      for (let k = 0; k < darkQuota; k++) {
        const index = topDarkIndexByBin[darkBase + k];
        if (index === -1) continue;
        darkCandidates.push({ index, score: topDarkScoreByBin[darkBase + k], layer: 'dark', stack: 0 });
      }
    }

    edgeCandidates.sort((a, b) => b.score - a.score);
    contourCandidates.sort((a, b) => b.score - a.score);
    brightCandidates.sort((a, b) => b.score - a.score);
    darkCandidates.sort((a, b) => b.score - a.score);

    const totalCandidates = edgeCandidates.length + contourCandidates.length + brightCandidates.length + darkCandidates.length;
    const keepCount = Math.min(this.config.maxPoints, totalCandidates);
    const uniqueTarget = Math.max(1, Math.floor(keepCount * 0.68));
    const edgeTarget = Math.floor(uniqueTarget * 0.30);
    const contourTarget = Math.floor(uniqueTarget * 0.22);
    const brightTarget = Math.floor(uniqueTarget * 0.28);
    const darkTarget = uniqueTarget - edgeTarget - contourTarget - brightTarget;

    const selected: LayerCandidate[] = [];
    const usedIndex = new Uint8Array(pixelCount);
    const takeLayer = (source: LayerCandidate[], targetCount: number): void => {
      for (let i = 0; i < source.length && targetCount > 0; i++) {
        const candidate = source[i];
        if (usedIndex[candidate.index] === 1) continue;
        usedIndex[candidate.index] = 1;
        selected.push({ ...candidate, stack: 0 });
        targetCount--;
      }
    };

    takeLayer(edgeCandidates, edgeTarget);
    takeLayer(contourCandidates, contourTarget);
    takeLayer(brightCandidates, brightTarget);
    takeLayer(darkCandidates, darkTarget);

    const duplicateCountByIndex = new Uint8Array(pixelCount);
    let edgeDuplicateCursor = 0;
    let contourDuplicateCursor = 0;
    while (selected.length < keepCount) {
      let duplicated = false;

      while (edgeDuplicateCursor < edgeCandidates.length) {
        const candidate = edgeCandidates[edgeDuplicateCursor++];
        if (candidate.score < edgeThreshold) continue;
        const maxExtra = candidate.score > 0.72 ? 3 : candidate.score > 0.52 ? 2 : 1;
        if (duplicateCountByIndex[candidate.index] >= maxExtra) continue;
        duplicateCountByIndex[candidate.index]++;
        selected.push({ ...candidate, stack: duplicateCountByIndex[candidate.index] });
        duplicated = true;
        break;
      }
      if (selected.length >= keepCount) break;

      while (contourDuplicateCursor < contourCandidates.length) {
        const candidate = contourCandidates[contourDuplicateCursor++];
        if (candidate.score < 0.2) continue;
        const maxExtra = candidate.score > 0.7 ? 2 : 1;
        if (duplicateCountByIndex[candidate.index] >= maxExtra) continue;
        duplicateCountByIndex[candidate.index]++;
        selected.push({ ...candidate, stack: duplicateCountByIndex[candidate.index] });
        duplicated = true;
        break;
      }
      if (!duplicated) break;
    }

    let edgeCursor = 0;
    let contourCursor = 0;
    let brightCursor = 0;
    let darkCursor = 0;
    while (selected.length < keepCount) {
      let picked = false;
      while (edgeCursor < edgeCandidates.length) {
        const candidate = edgeCandidates[edgeCursor++];
        if (usedIndex[candidate.index] === 1) continue;
        usedIndex[candidate.index] = 1;
        selected.push(candidate);
        picked = true;
        break;
      }
      if (selected.length >= keepCount) break;
      while (contourCursor < contourCandidates.length) {
        const candidate = contourCandidates[contourCursor++];
        if (usedIndex[candidate.index] === 1) continue;
        usedIndex[candidate.index] = 1;
        selected.push(candidate);
        picked = true;
        break;
      }
      if (selected.length >= keepCount) break;
      while (brightCursor < brightCandidates.length) {
        const candidate = brightCandidates[brightCursor++];
        if (usedIndex[candidate.index] === 1) continue;
        usedIndex[candidate.index] = 1;
        selected.push(candidate);
        picked = true;
        break;
      }
      if (selected.length >= keepCount) break;
      while (darkCursor < darkCandidates.length) {
        const candidate = darkCandidates[darkCursor++];
        if (usedIndex[candidate.index] === 1) continue;
        usedIndex[candidate.index] = 1;
        selected.push(candidate);
        picked = true;
        break;
      }
      if (!picked) break;
    }

    let count = 0;
    for (let n = 0; n < selected.length; n++) {
      const i = selected[n].index;
      const x = i % width;
      const y = Math.floor(i / width);
      const luma = this.smoothLuma[i];

      const nx = ((x - this.frameLeft) / Math.max(1, this.frameRight - this.frameLeft - 1)) * 2 - 1;
      const ny = 1 - ((y - this.frameTop) / Math.max(1, this.frameBottom - this.frameTop - 1)) * 2;
      const tone = THREE.MathUtils.clamp((luma - binaryThreshold) / Math.max(1e-6, 1 - binaryThreshold), 0, 1);
      const layer = selected[n].layer;
      const stack = selected[n].stack;
      const jitterScale = layer === 'edge' ? 0.004 : layer === 'contour' ? 0.005 : layer === 'bright' ? 0.006 : 0.008;
      const baseNoise = this.stableNoise(x, y);
      const stackNoise = this.stableNoise(x + stack * 11, y + stack * 17);
      const angle = stackNoise * Math.PI * 2;
      const stackRadius =
        stack <= 0
          ? 0
          : (layer === 'edge' ? 0.012 : layer === 'contour' ? 0.009 : 0.0) * (0.7 + stack * 0.28);
      const jitterX = Math.cos(angle) * stackRadius + (baseNoise - 0.5) * jitterScale;
      const jitterY = Math.sin(angle) * stackRadius + (stackNoise - 0.5) * jitterScale;
      const layerBaseDepth = layer === 'edge' ? 0.08 : layer === 'contour' ? 0.04 : layer === 'bright' ? 0.015 : -0.08;
      const layerDepthScale = layer === 'edge' ? 0.58 : layer === 'contour' ? 0.82 : layer === 'bright' ? 1.0 : 0.42;
      const stackDepthBoost = stack <= 0 ? 0 : layer === 'edge' ? stack * 0.018 : layer === 'contour' ? stack * 0.011 : 0;
      const depth = layerBaseDepth + tone * depthScale * layerDepthScale + stackDepthBoost;

      const p = count * 3;
      this.positions[p] = nx * scaleX + jitterX;
      this.positions[p + 1] = ny * scaleY + jitterY;
      this.positions[p + 2] = depth;

      const f = count * 2;
      this.flow[f] = 0;
      this.flow[f + 1] = 0;

      const idx = i * 4;
      const rawR = imageData[idx] / 255;
      const rawG = imageData[idx + 1] / 255;
      const rawB = imageData[idx + 2] / 255;
      const toneGlow = layer === 'edge'
        ? 0.34 + tone * 0.92 + stack * 0.08
        : layer === 'contour'
          ? 0.28 + tone * 0.82 + stack * 0.05
        : layer === 'bright'
          ? 0.22 + tone * 0.72
          : 0.16 + tone * 0.58;
      const layerGain =
        layer === 'edge'
          ? 1.14 + stack * 0.06
          : layer === 'contour'
            ? 1.06 + stack * 0.04
            : layer === 'bright'
              ? 0.94
              : 0.72;
      const gamma = 0.92;
      this.colors[p] = Math.min(1, Math.pow(rawR, gamma) * toneGlow * layerGain);
      this.colors[p + 1] = Math.min(1, Math.pow(rawG, gamma) * toneGlow * layerGain);
      this.colors[p + 2] = Math.min(1, Math.pow(rawB, gamma) * toneGlow * layerGain);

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
