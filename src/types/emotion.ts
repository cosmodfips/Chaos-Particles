export interface EmotionConfig {
  id: string;
  name: string;
  description?: string;
  color: string;
  particleCount: number;
  canvasWidth: number;
  canvasHeight: number;
  fontSize: number;
  fontSizeLarge: number;
  fontSizeMedium: number;
  fontSizeSmall: number;
  brightnessThreshold: number;
  pixelScale: number;
  noiseScale: number;
  displacement: number;
  speed: number;
  shape: number;
  textHue: number;
  textSaturation: number;
  textLightnessMin: number;
  textLightnessMax: number;
  haloHue: number;
  haloSaturation: number;
  haloLightnessMin: number;
  haloLightnessMax: number;
  textParticleRatio: number;
  scatterAmount: number;
  zScatter: number;
  haloRadiusMin: number;
  haloRadiusMax: number;
  haloZSpread: number;
  textParticleSizeMin: number;
  textParticleSizeMax: number;
  haloParticleSizeMin: number;
  haloParticleSizeMax: number;
  bloomIntensity: number;
  bloomThreshold: number;
  bloomSmoothing: number;
  bloomHeight: number;
  transitionSpeed: number;
  rotationSpeed: number;
  particleOpacity: number;
  skipInitialSphere: boolean;
}

const baseConfig: Omit<EmotionConfig, 'id' | 'name' | 'description' | 'color' | 'noiseScale' | 'displacement' | 'speed' | 'shape' | 'textHue' | 'textSaturation' | 'textLightnessMin' | 'textLightnessMax' | 'haloHue' | 'haloSaturation' | 'haloLightnessMin' | 'haloLightnessMax' | 'textParticleRatio' | 'scatterAmount' | 'zScatter' | 'haloRadiusMin' | 'haloRadiusMax' | 'haloZSpread' | 'textParticleSizeMin' | 'textParticleSizeMax' | 'haloParticleSizeMin' | 'haloParticleSizeMax' | 'bloomIntensity' | 'bloomThreshold' | 'bloomSmoothing' | 'bloomHeight' | 'transitionSpeed' | 'rotationSpeed' | 'particleOpacity'> = {
  particleCount: 500000,
  canvasWidth: 2048,
  canvasHeight: 1024,
  fontSize: 280,
  fontSizeLarge: 200,
  fontSizeMedium: 150,
  fontSizeSmall: 120,
  brightnessThreshold: 50,
  pixelScale: 0.008,
  skipInitialSphere: false,
};

export const defaultEmotions: Record<string, EmotionConfig> = {
  calm: {
    ...baseConfig,
    id: 'calm',
    name: '平静',
    description: '完美的球体，缓慢流动',
    color: '#0055aa',
    noiseScale: 0.5,
    displacement: 0.2,
    speed: 0.1,
    shape: 0.0,
    textHue: 0.583,
    textSaturation: 1,
    textLightnessMin: 0.7,
    textLightnessMax: 0.9,
    haloHue: 0.583,
    haloSaturation: 0.6,
    haloLightnessMin: 0.4,
    haloLightnessMax: 0.6,
    textParticleRatio: 0.8,
    scatterAmount: 0.03,
    zScatter: 0.2,
    haloRadiusMin: 0.5,
    haloRadiusMax: 2,
    haloZSpread: 2,
    textParticleSizeMin: 0.15,
    textParticleSizeMax: 0.55,
    haloParticleSizeMin: 0.05,
    haloParticleSizeMax: 0.1,
    bloomIntensity: 0.8,
    bloomThreshold: 0.5,
    bloomSmoothing: 0.2,
    bloomHeight: 300,
    transitionSpeed: 0.15,
    rotationSpeed: 0.02,
    particleOpacity: 0.8,
  },
  angry: {
    ...baseConfig,
    id: 'angry',
    name: '愤怒',
    description: '尖刺爆发效果',
    color: '#aa0011',
    noiseScale: 2.5,
    displacement: 1.5,
    speed: 1.2,
    shape: 1.0,
    textHue: 0.0,
    textSaturation: 1,
    textLightnessMin: 0.6,
    textLightnessMax: 0.9,
    haloHue: 0.0,
    haloSaturation: 0.8,
    haloLightnessMin: 0.4,
    haloLightnessMax: 0.6,
    textParticleRatio: 0.7,
    scatterAmount: 0.08,
    zScatter: 0.5,
    haloRadiusMin: 0.2,
    haloRadiusMax: 3,
    haloZSpread: 3,
    textParticleSizeMin: 0.2,
    textParticleSizeMax: 0.8,
    haloParticleSizeMin: 0.1,
    haloParticleSizeMax: 0.3,
    bloomIntensity: 0.5,
    bloomThreshold: 0.3,
    bloomSmoothing: 0.3,
    bloomHeight: 400,
    transitionSpeed: 0.3,
    rotationSpeed: 0.08,
    particleOpacity: 1,
  },
  cunning: {
    ...baseConfig,
    id: 'cunning',
    name: '狡黠',
    description: '旋转扭曲效果',
    color: '#00aa22',
    noiseScale: 1.2,
    displacement: 0.8,
    speed: 0.4,
    shape: 2.0,
    textHue: 0.333,
    textSaturation: 0.9,
    textLightnessMin: 0.6,
    textLightnessMax: 0.85,
    haloHue: 0.333,
    haloSaturation: 0.7,
    haloLightnessMin: 0.4,
    haloLightnessMax: 0.6,
    textParticleRatio: 0.75,
    scatterAmount: 0.05,
    zScatter: 0.3,
    haloRadiusMin: 0.3,
    haloRadiusMax: 2.5,
    haloZSpread: 2.5,
    textParticleSizeMin: 0.15,
    textParticleSizeMax: 0.5,
    haloParticleSizeMin: 0.08,
    haloParticleSizeMax: 0.2,
    bloomIntensity: 0.3,
    bloomThreshold: 0.4,
    bloomSmoothing: 0.25,
    bloomHeight: 350,
    transitionSpeed: 0.2,
    rotationSpeed: 0.04,
    particleOpacity: 0.85,
  },
  joy: {
    ...baseConfig,
    id: 'joy',
    name: '欣喜',
    description: '弹跳脉冲效果',
    color: '#aa2288',
    noiseScale: 0.8,
    displacement: 0.6,
    speed: 0.8,
    shape: 3.0,
    textHue: 0.889,
    textSaturation: 0.9,
    textLightnessMin: 0.7,
    textLightnessMax: 0.95,
    haloHue: 0.778,
    haloSaturation: 0.8,
    haloLightnessMin: 0.5,
    haloLightnessMax: 0.7,
    textParticleRatio: 0.85,
    scatterAmount: 0.04,
    zScatter: 0.25,
    haloRadiusMin: 0.4,
    haloRadiusMax: 2,
    haloZSpread: 2,
    textParticleSizeMin: 0.2,
    textParticleSizeMax: 0.6,
    haloParticleSizeMin: 0.1,
    haloParticleSizeMax: 0.25,
    bloomIntensity: 0.4,
    bloomThreshold: 0.35,
    bloomSmoothing: 0.2,
    bloomHeight: 400,
    transitionSpeed: 0.25,
    rotationSpeed: 0.05,
    particleOpacity: 0.9,
  },
  silent: {
    ...baseConfig,
    id: 'silent',
    name: '静默',
    description: '收缩密集效果',
    color: '#111111',
    noiseScale: 0.1,
    displacement: 0.05,
    speed: 0.02,
    shape: 4.0,
    textHue: 0.0,
    textSaturation: 0,
    textLightnessMin: 0.3,
    textLightnessMax: 0.5,
    haloHue: 0.0,
    haloSaturation: 0,
    haloLightnessMin: 0.1,
    haloLightnessMax: 0.3,
    textParticleRatio: 0.9,
    scatterAmount: 0.02,
    zScatter: 0.1,
    haloRadiusMin: 0.1,
    haloRadiusMax: 1,
    haloZSpread: 1,
    textParticleSizeMin: 0.1,
    textParticleSizeMax: 0.3,
    haloParticleSizeMin: 0.05,
    haloParticleSizeMax: 0.1,
    bloomIntensity: 0.1,
    bloomThreshold: 0.6,
    bloomSmoothing: 0.3,
    bloomHeight: 250,
    transitionSpeed: 0.1,
    rotationSpeed: 0.01,
    particleOpacity: 0.6,
  },
  charming: {
    ...baseConfig,
    id: 'charming',
    name: '迷人',
    description: '波纹平滑效果',
    color: '#6611aa',
    noiseScale: 0.3,
    displacement: 0.4,
    speed: 0.3,
    shape: 5.0,
    textHue: 0.75,
    textSaturation: 0.8,
    textLightnessMin: 0.65,
    textLightnessMax: 0.9,
    haloHue: 0.75,
    haloSaturation: 0.6,
    haloLightnessMin: 0.45,
    haloLightnessMax: 0.65,
    textParticleRatio: 0.82,
    scatterAmount: 0.03,
    zScatter: 0.2,
    haloRadiusMin: 0.4,
    haloRadiusMax: 2,
    haloZSpread: 2,
    textParticleSizeMin: 0.18,
    textParticleSizeMax: 0.5,
    haloParticleSizeMin: 0.08,
    haloParticleSizeMax: 0.18,
    bloomIntensity: 0.35,
    bloomThreshold: 0.4,
    bloomSmoothing: 0.2,
    bloomHeight: 350,
    transitionSpeed: 0.18,
    rotationSpeed: 0.03,
    particleOpacity: 0.85,
  },
};

export function createEmotionFromConfig(
  id: string,
  name: string,
  config: Partial<EmotionConfig>
): EmotionConfig {
  return {
    ...defaultEmotions.calm,
    id,
    name,
    ...config,
  };
}
