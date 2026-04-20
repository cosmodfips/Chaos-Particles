import { create } from 'zustand'

export type EmotionType = 'calm' | 'angry' | 'cunning' | 'joy' | 'silent' | 'charming';
export type AudioSourceType = 'none' | 'mic' | 'system';

interface AppState {
  audioSource: AudioSourceType;
  emotion: EmotionType;
  asrText: string;
  asrModel: string;
  setAudioSource: (source: AudioSourceType) => void;
  setEmotion: (emotion: EmotionType) => void;
  setAsrText: (text: string) => void;
  setAsrModel: (model: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  audioSource: 'none',
  emotion: 'calm',
  asrText: 'CHAOS PARTICLES', // 默认显示的文字
  asrModel: import.meta.env.VITE_CLOUD_ASR_MODEL || 'FunAudioLLM/SenseVoiceSmall', // 硅基流动推荐默认模型
  setAudioSource: (source) => set({ audioSource: source }),
  setEmotion: (emotion) => set({ emotion }),
  setAsrText: (text) => set({ asrText: text }),
  setAsrModel: (model) => set({ asrModel: model }),
}))
