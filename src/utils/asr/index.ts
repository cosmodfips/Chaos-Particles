/**
 * ASR 模块统一导出
 */

export * from './types';
export * from './audioProcessor';
export * from './siliconFlowASR';
export * from './browserASRAdapter';

import { speechRecognizer } from '../speech';
import { SiliconFlowASRProvider } from './siliconFlowASR';
import { BrowserASRAdapter } from './browserASRAdapter';
import { ASRProvider } from './types';

// 创建 ASR 提供者实例
const SILICON_FLOW_API_KEY = import.meta.env.VITE_SILICON_FLOW_API_KEY || '';
const SILICON_FLOW_MODEL = import.meta.env.VITE_SILICON_FLOW_MODEL || 'FunAudioLLM/SenseVoiceSmall';

// 浏览器原生 ASR (使用适配器包装)
export const browserASR: ASRProvider = new BrowserASRAdapter(speechRecognizer);

// 硅基流动 ASR
export const siliconFlowASR: ASRProvider = new SiliconFlowASRProvider(
  SILICON_FLOW_API_KEY,
  SILICON_FLOW_MODEL
);

// 默认导出硅基流动（如果配置了API Key）
export const defaultASR: ASRProvider = SILICON_FLOW_API_KEY
  ? siliconFlowASR
  : browserASR;
