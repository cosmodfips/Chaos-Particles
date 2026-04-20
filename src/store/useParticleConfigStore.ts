import { create } from 'zustand';

export interface ParticleConfig {
  // 粒子数量
  particleCount: number;
  
  // 文字采样参数
  canvasWidth: number;
  canvasHeight: number;
  fontSize: number;
  fontSizeLarge: number;
  fontSizeMedium: number;
  fontSizeSmall: number;
  brightnessThreshold: number;
  pixelScale: number;
  
  // 粒子分布
  textParticleRatio: number; // 文字主体粒子比例 (0-1)
  scatterAmount: number;
  zScatter: number;
  
  // 光晕参数
  haloRadiusMin: number;
  haloRadiusMax: number;
  haloZSpread: number;
  
  // 颜色
  textHue: number;
  textSaturation: number;
  textLightnessMin: number;
  textLightnessMax: number;
  haloHue: number;
  haloSaturation: number;
  haloLightnessMin: number;
  haloLightnessMax: number;
  
  // 粒子大小
  textParticleSizeMin: number;
  textParticleSizeMax: number;
  haloParticleSizeMin: number;
  haloParticleSizeMax: number;
  
  // Bloom 效果
  bloomIntensity: number;
  bloomThreshold: number;
  bloomSmoothing: number;
  bloomHeight: number;
  
  // Shader 透明度
  particleOpacity: number;
  
  // 动画参数
  transitionSpeed: number;
  rotationSpeed: number;
  
  // 动画形态 (0-5: 平静, 愤怒, 狡黠, 欣喜, 静默, 迷人)
  shape: number;

  // 初始状态
  skipInitialSphere: boolean;
}

interface ParticleConfigState extends ParticleConfig {
  // 更新方法
  setParticleCount: (count: number) => void;
  setCanvasSize: (width: number, height: number) => void;
  setFontSizes: (base: number, large: number, medium: number, small: number) => void;
  setBrightnessThreshold: (threshold: number) => void;
  setPixelScale: (scale: number) => void;
  setTextParticleRatio: (ratio: number) => void;
  setScatterAmount: (amount: number) => void;
  setZScatter: (z: number) => void;
  setHaloRadius: (min: number, max: number) => void;
  setHaloZSpread: (spread: number) => void;
  setTextColor: (hue: number, saturation: number, lightnessMin: number, lightnessMax: number) => void;
  setHaloColor: (hue: number, saturation: number, lightnessMin: number, lightnessMax: number) => void;
  setParticleSizes: (textMin: number, textMax: number, haloMin: number, haloMax: number) => void;
  setBloom: (intensity: number, threshold: number, smoothing: number, height: number) => void;
  setBloomIntensity: (intensity: number) => void;
  setBloomThreshold: (threshold: number) => void;
  setBloomSmoothing: (smoothing: number) => void;
  setParticleOpacity: (opacity: number) => void;
  setTransitionSpeed: (speed: number) => void;
  setRotationSpeed: (speed: number) => void;
  setShape: (shape: number) => void;
  setSkipInitialSphere: (skip: boolean) => void;

  // 重置为默认值
  resetToDefaults: () => void;
}

const defaultConfig: ParticleConfig = {
  // 粒子数量
  particleCount: 500000,
  
  // 文字采样参数
  canvasWidth: 2048,
  canvasHeight: 1024,
  fontSize: 280,
  fontSizeLarge: 200,
  fontSizeMedium: 150,
  fontSizeSmall: 120,
  brightnessThreshold: 50,
  pixelScale: 0.008,
  
  // 粒子分布
  textParticleRatio: 0.8,
  scatterAmount: 0.03,
  zScatter: 0.2,
  
  // 光晕参数
  haloRadiusMin: 0.01,
  haloRadiusMax: 1,
  haloZSpread: 2,
  
  // 颜色
  textHue: 0,
  textSaturation: 0,
  textLightnessMin: 0.9,
  textLightnessMax: 1.0,
  haloHue: 0,
  haloSaturation: 0.6,
  haloLightnessMin: 0.4,
  haloLightnessMax: 0.7,
  
  // 粒子大小
  textParticleSizeMin: 0.15,
  textParticleSizeMax: 0.55,
  haloParticleSizeMin: 0.05,
  haloParticleSizeMax: 0.1,
  
  // Bloom 效果
  bloomIntensity: 0.8,
  bloomThreshold: 0.5,
  bloomSmoothing: 0.2,
  bloomHeight: 300,
  
  // Shader 透明度
  particleOpacity: 0.8,
  
  // 动画参数
  transitionSpeed: 0.15,
  rotationSpeed: 0.02,
  shape: 0.0,

  // 初始状态
  skipInitialSphere: false,
};

export const useParticleConfigStore = create<ParticleConfigState>((set) => ({
  ...defaultConfig,
  
  setParticleCount: (count) => set({ particleCount: count }),
  
  setCanvasSize: (width, height) => set({ canvasWidth: width, canvasHeight: height }),
  
  setFontSizes: (base, large, medium, small) => set({
    fontSize: base,
    fontSizeLarge: large,
    fontSizeMedium: medium,
    fontSizeSmall: small,
  }),
  
  setBrightnessThreshold: (threshold) => set({ brightnessThreshold: threshold }),
  
  setPixelScale: (scale) => set({ pixelScale: scale }),
  
  setTextParticleRatio: (ratio) => set({ textParticleRatio: ratio }),
  
  setScatterAmount: (amount) => set({ scatterAmount: amount }),
  
  setZScatter: (z) => set({ zScatter: z }),
  
  setHaloRadius: (min, max) => set({ haloRadiusMin: min, haloRadiusMax: max }),
  
  setHaloZSpread: (spread) => set({ haloZSpread: spread }),
  
  setTextColor: (hue, saturation, lightnessMin, lightnessMax) => set({
    textHue: hue,
    textSaturation: saturation,
    textLightnessMin: lightnessMin,
    textLightnessMax: lightnessMax,
  }),
  
  setHaloColor: (hue, saturation, lightnessMin, lightnessMax) => set({
    haloHue: hue,
    haloSaturation: saturation,
    haloLightnessMin: lightnessMin,
    haloLightnessMax: lightnessMax,
  }),
  
  setParticleSizes: (textMin, textMax, haloMin, haloMax) => set({
    textParticleSizeMin: textMin,
    textParticleSizeMax: textMax,
    haloParticleSizeMin: haloMin,
    haloParticleSizeMax: haloMax,
  }),
  
  setBloom: (intensity, threshold, smoothing, height) => set({
    bloomIntensity: intensity,
    bloomThreshold: threshold,
    bloomSmoothing: smoothing,
    bloomHeight: height,
  }),

  setBloomIntensity: (intensity) => set({ bloomIntensity: intensity }),
  setBloomThreshold: (threshold) => set({ bloomThreshold: threshold }),
  setBloomSmoothing: (smoothing) => set({ bloomSmoothing: smoothing }),

  setParticleOpacity: (opacity) => set({ particleOpacity: opacity }),

  setTransitionSpeed: (speed) => set({ transitionSpeed: speed }),

  setRotationSpeed: (speed) => set({ rotationSpeed: speed }),
  
  setShape: (shape) => set({ shape }),

  setSkipInitialSphere: (skip) => set({ skipInitialSphere: skip }),

  resetToDefaults: () => set({ ...defaultConfig }),
}));
