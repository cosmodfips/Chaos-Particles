import React, { useState, useCallback } from 'react';
import { useEmotionStore } from '../store/useEmotionStore';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs: (string | undefined | null | false)[]) => twMerge(clsx(inputs));
import { defaultEmotions } from '../types/emotion';
import { Heart, Save, Trash2, Download, Upload, Plus, X, Sparkles } from 'lucide-react';

interface EmotionPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EmotionPanel: React.FC<EmotionPanelProps> = ({ isOpen, onClose }) => {
  const {
    emotions,
    currentEmotionId,
    setCurrentEmotion,
    saveCustomEmotion,
    deleteCustomEmotion,
    exportEmotion,
    importEmotion,
    exportAllEmotions,
    importAllEmotions,
  } = useEmotionStore();

  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [newEmotionName, setNewEmotionName] = useState('');
  const [importText, setImportText] = useState('');
  const [showImportDialog, setShowImportDialog] = useState(false);

  // 检查是否是默认情绪
  const isDefaultEmotion = useCallback((id: string) => {
    return Object.keys(defaultEmotions).includes(id);
  }, []);

  // 保存当前情绪为新预设
  const handleSaveEmotion = () => {
    if (!newEmotionName.trim()) return;
    
    const currentEmotion = emotions[currentEmotionId];
    const newId = saveCustomEmotion(newEmotionName, {
      ...currentEmotion,
      name: newEmotionName,
    });
    
    if (newId) {
      setNewEmotionName('');
      setShowSaveDialog(false);
      setCurrentEmotion(newId);
    }
  };

  // 删除自定义情绪
  const handleDeleteEmotion = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('确定要删除这个情绪预设吗？')) {
      deleteCustomEmotion(id);
    }
  };

  // 导出情绪
  const handleExportEmotion = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const json = exportEmotion(id);
    if (json) {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${emotions[id].name}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  // 导出所有情绪
  const handleExportAll = () => {
    const json = exportAllEmotions();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'custom-emotions.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // 导入情绪
  const handleImportEmotion = () => {
    if (!importText.trim()) return;
    
    const newId = importEmotion(importText);
    if (newId) {
      setCurrentEmotion(newId);
      setImportText('');
      setShowImportDialog(false);
      alert('情绪预设导入成功！');
    } else {
      alert('导入失败，请检查 JSON 格式');
    }
  };

  // 从文件导入
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        // 尝试作为单个情绪导入
        let newId = importEmotion(content);
        
        // 如果失败，尝试作为多个情绪导入
        if (!newId) {
          const success = importAllEmotions(content);
          if (success) {
            alert('情绪预设导入成功！');
          } else {
            alert('导入失败，请检查 JSON 格式');
          }
        } else {
          setCurrentEmotion(newId);
          alert('情绪预设导入成功！');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // 重置 input
  };

  return (
    <>
      {/* 面板 */}
      <div
        className={cn(
          "fixed top-0 left-0 h-full w-80 bg-black/80 backdrop-blur-xl border-r border-white/10 z-50 transition-transform duration-300 overflow-hidden flex flex-col",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            情绪预设
          </h2>
          <div className="flex gap-2">
            <button
              onClick={handleExportAll}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 hover:text-white transition-colors"
              title="导出所有自定义情绪"
            >
              <Download className="w-4 h-4" />
            </button>
            <label className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 hover:text-white transition-colors cursor-pointer">
              <Upload className="w-4 h-4" />
              <input
                type="file"
                accept=".json"
                onChange={handleFileImport}
                className="hidden"
              />
            </label>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 情绪列表 */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {/* 默认情绪 */}
          <div className="text-xs text-white/40 mb-2">默认预设</div>
          {Object.entries(defaultEmotions).map(([id, emotion]) => (
            <button
              key={id}
              onClick={() => setCurrentEmotion(id)}
              className={cn(
                "w-full p-3 rounded-lg border transition-all text-left",
                currentEmotionId === id
                  ? "bg-white/20 border-white/40 text-white"
                  : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:border-white/20"
              )}
            >
              <div className="font-medium">{emotion.name}</div>
              <div className="text-xs text-white/50 mt-1">{emotion.description}</div>
            </button>
          ))}

          {/* 自定义情绪 */}
          {Object.entries(emotions).some(([id]) => !isDefaultEmotion(id)) && (
            <>
              <div className="text-xs text-white/40 mt-4 mb-2">自定义预设</div>
              {Object.entries(emotions)
                .filter(([id]) => !isDefaultEmotion(id))
                .map(([id, emotion]) => (
                  <div
                    key={id}
                    className={cn(
                      "group relative p-3 rounded-lg border transition-all",
                      currentEmotionId === id
                        ? "bg-white/20 border-white/40 text-white"
                        : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:border-white/20"
                    )}
                  >
                    <button
                      onClick={() => setCurrentEmotion(id)}
                      className="w-full text-left"
                    >
                      <div className="font-medium">{emotion.name}</div>
                      {emotion.description && (
                        <div className="text-xs text-white/50 mt-1">{emotion.description}</div>
                      )}
                    </button>
                    
                    {/* 操作按钮 */}
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => handleExportEmotion(id, e)}
                        className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white/60 hover:text-white"
                        title="导出"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteEmotion(id, e)}
                        className="p-1.5 rounded bg-red-500/20 hover:bg-red-500/40 text-red-400 hover:text-red-300"
                        title="删除"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
            </>
          )}
        </div>

        {/* 底部操作栏 */}
        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            onClick={() => setShowSaveDialog(true)}
            className="w-full p-3 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 flex items-center justify-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            保存当前设置为预设
          </button>
          
          <button
            onClick={() => setShowImportDialog(true)}
            className="w-full p-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            从文本导入
          </button>
        </div>
      </div>

      {/* 保存对话框 */}
      {showSaveDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center">
          <div className="bg-black/90 border border-white/20 rounded-xl p-6 w-80">
            <h3 className="text-white font-semibold mb-4">保存情绪预设</h3>
            <input
              type="text"
              value={newEmotionName}
              onChange={(e) => setNewEmotionName(e.target.value)}
              placeholder="输入预设名称"
              className="w-full p-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
              autoFocus
            />
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setShowSaveDialog(false)}
                className="flex-1 p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/70 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSaveEmotion}
                disabled={!newEmotionName.trim()}
                className="flex-1 p-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 导入对话框 */}
      {showImportDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center">
          <div className="bg-black/90 border border-white/20 rounded-xl p-6 w-96">
            <h3 className="text-white font-semibold mb-4">导入情绪预设</h3>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="粘贴 JSON 内容"
              className="w-full h-32 p-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-white/40 resize-none font-mono text-xs"
              autoFocus
            />
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setShowImportDialog(false)}
                className="flex-1 p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/70 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleImportEmotion}
                disabled={!importText.trim()}
                className="flex-1 p-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                导入
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
