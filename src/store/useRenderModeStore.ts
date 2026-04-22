import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RenderMode } from '../modules/video-expression/types';

interface RenderModeState {
  renderMode: RenderMode;
  setRenderMode: (mode: RenderMode) => void;
}

export const useRenderModeStore = create<RenderModeState>()(
  persist(
    (set) => ({
      renderMode: 'text',
      setRenderMode: (mode) => set({ renderMode: mode }),
    }),
    {
      name: 'video-render-mode',
    }
  )
);
