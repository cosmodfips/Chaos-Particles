import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EmotionConfig, defaultEmotions, createEmotionFromConfig } from '../types/emotion';

interface EmotionState {
  // 当前选中的情绪
  currentEmotionId: string;
  
  // 所有情绪（默认 + 自定义）
  emotions: Record<string, EmotionConfig>;
  
  // 操作方法
  setCurrentEmotion: (id: string) => void;
  getCurrentEmotion: () => EmotionConfig;
  
  // 自定义情绪管理
  saveCustomEmotion: (name: string, config: Partial<EmotionConfig>) => string;
  updateCustomEmotion: (id: string, config: Partial<EmotionConfig>) => void;
  deleteCustomEmotion: (id: string) => void;
  
  // 导出/导入
  exportEmotion: (id: string) => string;
  importEmotion: (jsonString: string) => string | null;
  exportAllEmotions: () => string;
  importAllEmotions: (jsonString: string) => boolean;
  
  // 重置为默认
  resetToDefault: (id: string) => void;
}

// 生成唯一ID
function generateId(): string {
  return `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// 检查是否是默认情绪
function isDefaultEmotion(id: string): boolean {
  return Object.keys(defaultEmotions).includes(id);
}

export const useEmotionStore = create<EmotionState>()(
  persist(
    (set, get) => ({
      // 初始状态
      currentEmotionId: 'calm',
      emotions: { ...defaultEmotions },
      
      // 设置当前情绪
      setCurrentEmotion: (id) => {
        const { emotions } = get();
        if (emotions[id]) {
          set({ currentEmotionId: id });
        }
      },
      
      // 获取当前情绪配置
      getCurrentEmotion: () => {
        const { emotions, currentEmotionId } = get();
        return emotions[currentEmotionId] || defaultEmotions.calm;
      },
      
      // 保存自定义情绪
      saveCustomEmotion: (name, config) => {
        const id = generateId();
        const newEmotion = createEmotionFromConfig(id, name, config);
        
        set((state) => ({
          emotions: {
            ...state.emotions,
            [id]: newEmotion,
          },
        }));
        
        return id;
      },
      
      // 更新自定义情绪
      updateCustomEmotion: (id, config) => {
        if (isDefaultEmotion(id)) {
          console.warn('Cannot update default emotion:', id);
          return;
        }
        
        set((state) => ({
          emotions: {
            ...state.emotions,
            [id]: {
              ...state.emotions[id],
              ...config,
            },
          },
        }));
      },
      
      // 删除自定义情绪
      deleteCustomEmotion: (id) => {
        if (isDefaultEmotion(id)) {
          console.warn('Cannot delete default emotion:', id);
          return;
        }
        
        set((state) => {
          const { [id]: _, ...remainingEmotions } = state.emotions;
          return {
            emotions: remainingEmotions,
            // 如果删除的是当前选中的情绪，切换到 calm
            currentEmotionId: state.currentEmotionId === id ? 'calm' : state.currentEmotionId,
          };
        });
      },
      
      // 导出单个情绪为 JSON
      exportEmotion: (id) => {
        const { emotions } = get();
        const emotion = emotions[id];
        if (!emotion) return '';
        
        return JSON.stringify(emotion, null, 2);
      },
      
      // 导入单个情绪
      importEmotion: (jsonString) => {
        try {
          const emotion = JSON.parse(jsonString) as EmotionConfig;
          
          // 验证必要字段
          if (!emotion.name) {
            console.error('Invalid emotion: missing name');
            return null;
          }
          
          // 生成新ID
          const id = generateId();
          const newEmotion = {
            ...emotion,
            id,
          };
          
          set((state) => ({
            emotions: {
              ...state.emotions,
              [id]: newEmotion,
            },
          }));
          
          return id;
        } catch (error) {
          console.error('Failed to import emotion:', error);
          return null;
        }
      },
      
      // 导出所有自定义情绪
      exportAllEmotions: () => {
        const { emotions } = get();
        const customEmotions: Record<string, EmotionConfig> = {};
        
        Object.entries(emotions).forEach(([id, emotion]) => {
          if (!isDefaultEmotion(id)) {
            customEmotions[id] = emotion;
          }
        });
        
        return JSON.stringify(customEmotions, null, 2);
      },
      
      // 导入所有情绪
      importAllEmotions: (jsonString) => {
        try {
          const importedEmotions = JSON.parse(jsonString) as Record<string, EmotionConfig>;
          
          set((state) => {
            const newEmotions: Record<string, EmotionConfig> = { ...defaultEmotions };
            
            Object.entries(importedEmotions).forEach(([_, emotion]) => {
              if (emotion.name) {
                const id = generateId();
                newEmotions[id] = {
                  ...emotion,
                  id,
                };
              }
            });
            
            return { emotions: newEmotions };
          });
          
          return true;
        } catch (error) {
          console.error('Failed to import emotions:', error);
          return false;
        }
      },
      
      // 重置为默认
      resetToDefault: (id) => {
        if (!isDefaultEmotion(id)) {
          console.warn('Cannot reset non-default emotion:', id);
          return;
        }
        
        set((state) => ({
          emotions: {
            ...state.emotions,
            [id]: defaultEmotions[id as keyof typeof defaultEmotions],
          },
        }));
      },
    }),
    {
      name: 'emotion-store',
      // 只持久化自定义情绪和当前选中
      partialize: (state) => ({
        currentEmotionId: state.currentEmotionId,
        emotions: Object.fromEntries(
          Object.entries(state.emotions).filter(([id]) => !isDefaultEmotion(id))
        ),
      }),
      // 合并时保留默认情绪
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<EmotionState>;
        return {
          ...currentState,
          currentEmotionId: persisted.currentEmotionId || 'calm',
          emotions: {
            ...defaultEmotions,
            ...persisted.emotions,
          },
        };
      },
    }
  )
);
