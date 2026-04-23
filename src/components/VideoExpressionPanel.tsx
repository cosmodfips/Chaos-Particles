import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Camera, Sparkles, ChevronUp, ChevronDown } from 'lucide-react';
import { useRenderModeStore } from '../store/useRenderModeStore';
import { useVideoExpressionStore } from '../store/useVideoExpressionStore';

const cn = (...inputs: (string | undefined | null | false)[]) => twMerge(clsx(inputs));

const MODE_OPTIONS = [
  { label: '文字', value: 'text' as const },
  { label: '视频', value: 'video' as const },
  { label: '混合', value: 'hybrid' as const },
];

const TONE_PRESETS = [
  { key: 'low' as const, label: '低对比' },
  { key: 'medium' as const, label: '中对比' },
  { key: 'high' as const, label: '高对比' },
];

const PROCESSING_OPTIONS = [
  { label: '当前基线', value: 'baseline' as const },
  { label: 'GPU 辅助', value: 'gpu_assist' as const },
];

export const VideoExpressionPanel: React.FC = () => {
  const [open, setOpen] = useState(false);
  const previousBlobUrlRef = useRef<string | null>(null);
  const { renderMode, setRenderMode } = useRenderModeStore();
  const {
    enabled,
    setEnabled,
    sourceType,
    setSourceType,
    processingMode,
    setProcessingMode,
    setLocalVideoUrl,
    brightBias,
    setBrightBias,
    lumaThresholdShift,
    setLumaThresholdShift,
    edgeThreshold,
    setEdgeThreshold,
    motionThreshold,
    setMotionThreshold,
    temporalSmoothing,
    setTemporalSmoothing,
    flowStrength,
    setFlowStrength,
    pointSize,
    setPointSize,
    shaderLayerCount,
    setShaderLayerCount,
    shaderDeflectionDistance,
    setShaderDeflectionDistance,
    shaderParticipation,
    setShaderParticipation,
    shaderDepthSpacing,
    setShaderDepthSpacing,
    shaderRotationOffset,
    setShaderRotationOffset,
    applyTonePreset,
  } = useVideoExpressionStore();

  useEffect(() => {
    return () => {
      if (previousBlobUrlRef.current) {
        URL.revokeObjectURL(previousBlobUrlRef.current);
      }
    };
  }, []);

  return (
    <div className="fixed top-4 left-4 z-40 pointer-events-auto">
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 px-3 py-2 bg-black/60 backdrop-blur-md rounded-xl border border-white/15 text-white/80 hover:text-white hover:bg-black/80 transition-colors"
          title="视频表达模块"
        >
          <Camera className="w-4 h-4" />
          <span className="text-xs">视频表达</span>
          <ChevronDown className="w-3 h-3" />
        </button>
      )}

      {open && (
        <div className="w-72 bg-black/65 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-white/90">
              <Sparkles className="w-4 h-4" />
              <span className="text-sm font-medium">Video Expression</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/50 hover:text-white/80">
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-white/60">模块开关</span>
            <button
              onClick={() => setEnabled(!enabled)}
              className={cn(
                'px-2.5 py-1 rounded text-xs border transition-colors',
                enabled
                  ? 'bg-cyan-500/25 border-cyan-400/40 text-cyan-200'
                  : 'bg-white/5 border-white/15 text-white/55'
              )}
            >
              {enabled ? '已启用' : '已关闭'}
            </button>
          </div>

          <div className="mb-3">
            <div className="text-xs text-white/60 mb-2">渲染模式</div>
            <div className="grid grid-cols-3 gap-2">
              {MODE_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  onClick={() => setRenderMode(item.value)}
                  className={cn(
                    'py-1.5 text-xs rounded border transition-colors',
                    renderMode === item.value
                      ? 'bg-blue-500/25 border-blue-400/50 text-blue-200'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white/80'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <div className="text-xs text-white/60 mb-2">处理模式</div>
            <div className="grid grid-cols-2 gap-2">
              {PROCESSING_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  onClick={() => setProcessingMode(item.value)}
                  className={cn(
                    'py-1.5 text-xs rounded border transition-colors',
                    processingMode === item.value
                      ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white/80'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <div className="text-xs text-white/60 mb-2">视频来源</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setSourceType('screen')}
                className={cn(
                  'py-1.5 text-xs rounded border transition-colors',
                  sourceType === 'screen'
                    ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white/80'
                )}
              >
                录屏
              </button>
              <button
                onClick={() => setSourceType('local')}
                className={cn(
                  'py-1.5 text-xs rounded border transition-colors',
                  sourceType === 'local'
                    ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white/80'
                )}
              >
                本地视频
              </button>
            </div>
            {sourceType === 'local' && (
              <label className="mt-2 block text-xs text-white/60">
                选择视频文件
                <input
                  className="w-full mt-1 text-xs text-white/70 file:mr-2 file:px-2 file:py-1 file:rounded file:border-0 file:bg-white/10 file:text-white/80"
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = URL.createObjectURL(file);
                    if (previousBlobUrlRef.current) {
                      URL.revokeObjectURL(previousBlobUrlRef.current);
                    }
                    previousBlobUrlRef.current = url;
                    setLocalVideoUrl(url);
                  }}
                />
              </label>
            )}
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="text-xs text-white/60 mb-2">光影预设</div>
              <div className="grid grid-cols-3 gap-2">
                {TONE_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    onClick={() => applyTonePreset(preset.key)}
                    className="py-1.5 text-xs rounded border transition-colors bg-white/5 border-white/10 text-white/70 hover:text-white/90 hover:bg-white/10"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block text-xs text-white/60">
              亮部偏置: {brightBias.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={brightBias}
                onChange={(e) => setBrightBias(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              明暗阈值: {lumaThresholdShift.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={-0.3}
                max={0.3}
                step={0.01}
                value={lumaThresholdShift}
                onChange={(e) => setLumaThresholdShift(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              线条阈值: {edgeThreshold.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0.05}
                max={0.8}
                step={0.01}
                value={edgeThreshold}
                onChange={(e) => setEdgeThreshold(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              前景阈值: {motionThreshold.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0.02}
                max={0.4}
                step={0.01}
                value={motionThreshold}
                onChange={(e) => setMotionThreshold(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              稳态系数: {temporalSmoothing.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0}
                max={0.95}
                step={0.01}
                value={temporalSmoothing}
                onChange={(e) => setTemporalSmoothing(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              流动强度: {flowStrength.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0}
                max={3}
                step={0.05}
                value={flowStrength}
                onChange={(e) => setFlowStrength(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              点大小: {pointSize.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0.02}
                max={0.2}
                step={0.01}
                value={pointSize}
                onChange={(e) => setPointSize(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              Shader 层数: {shaderLayerCount}
              <input
                className="w-full mt-1"
                type="range"
                min={1}
                max={8}
                step={1}
                value={shaderLayerCount}
                onChange={(e) => setShaderLayerCount(parseInt(e.target.value, 10))}
              />
            </label>
            <label className="block text-xs text-white/60">
              偏转距离: {shaderDeflectionDistance.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0}
                max={3}
                step={0.05}
                value={shaderDeflectionDistance}
                onChange={(e) => setShaderDeflectionDistance(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              参与比例: {shaderParticipation.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={shaderParticipation}
                onChange={(e) => setShaderParticipation(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              纵深间距: {shaderDepthSpacing.toFixed(2)}
              <input
                className="w-full mt-1"
                type="range"
                min={0}
                max={0.8}
                step={0.01}
                value={shaderDepthSpacing}
                onChange={(e) => setShaderDepthSpacing(parseFloat(e.target.value))}
              />
            </label>
            <label className="block text-xs text-white/60">
              偏转起始角: {shaderRotationOffset.toFixed(0)}°
              <input
                className="w-full mt-1"
                type="range"
                min={-180}
                max={180}
                step={1}
                value={shaderRotationOffset}
                onChange={(e) => setShaderRotationOffset(parseFloat(e.target.value))}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
