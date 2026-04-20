import React, { useState } from 'react';
import { useParticleConfigStore } from '../store/useParticleConfigStore';
import { useEmotionStore } from '../store/useEmotionStore';
import { Settings, X, RotateCcw, ChevronDown, ChevronUp, Save } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs: (string | undefined | null | false)[]) => twMerge(clsx(inputs));

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  unit?: string;
}

const Slider: React.FC<SliderProps> = ({ label, value, min, max, step, onChange, unit }) => (
  <div className="flex flex-col gap-1">
    <div className="flex justify-between text-xs text-white/60">
      <span>{label}</span>
      <span>{value.toFixed(step < 0.01 ? 3 : step < 1 ? 2 : 0)}{unit}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-1 bg-white/20 rounded-lg appearance-none cursor-pointer hover:bg-white/30 transition-colors"
    />
  </div>
);

interface ColorPickerProps {
  label: string;
  hue: number;
  saturation: number;
  lightnessMin: number;
  lightnessMax: number;
  onHueChange: (value: number) => void;
  onSaturationChange: (value: number) => void;
  onLightnessMinChange: (value: number) => void;
  onLightnessMaxChange: (value: number) => void;
}

// 色相条组件
const HueSlider: React.FC<{ value: number; onChange: (value: number) => void }> = ({ value, onChange }) => {
  const hues = Array.from({ length: 12 }, (_, i) => i * 30);
  
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-white/60">色相</span>
      <div className="flex gap-1">
        {hues.map((h) => (
          <button
            key={h}
            onClick={() => onChange(h)}
            className={cn(
              "w-6 h-6 rounded border-2 transition-all",
              Math.abs(value - h) < 15 ? "border-white scale-110" : "border-transparent hover:scale-105"
            )}
            style={{ backgroundColor: `hsl(${h}, 100%, 50%)` }}
            title={`色相 ${h}°`}
          />
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={360}
        step={1}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1 bg-gradient-to-r from-red-500 via-green-500 to-blue-500 rounded-lg appearance-none cursor-pointer"
      />
    </div>
  );
};

// 饱和度条
const SaturationSlider: React.FC<{ value: number; hue: number; onChange: (value: number) => void }> = ({ value, hue, onChange }) => (
  <div className="flex flex-col gap-1">
    <span className="text-xs text-white/60">饱和度</span>
    <input
      type="range"
      min={0}
      max={1}
      step={0.05}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-2 rounded-lg appearance-none cursor-pointer"
      style={{
        background: `linear-gradient(to right, hsl(${hue}, 0%, 50%), hsl(${hue}, 100%, 50%))`
      }}
    />
  </div>
);

// 亮度条
const LightnessSlider: React.FC<{ label: string; value: number; hue: number; saturation: number; onChange: (value: number) => void }> = ({ label, value, hue, saturation, onChange }) => (
  <div className="flex flex-col gap-1">
    <span className="text-xs text-white/60">{label}</span>
    <input
      type="range"
      min={0}
      max={1}
      step={0.05}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-2 rounded-lg appearance-none cursor-pointer"
      style={{
        background: `linear-gradient(to right, hsl(${hue}, ${saturation * 100}%, 0%), hsl(${hue}, ${saturation * 100}%, 50%), hsl(${hue}, ${saturation * 100}%, 100%))`
      }}
    />
  </div>
);

// 颜色选择器组件
const ColorPicker: React.FC<ColorPickerProps> = ({
  label,
  hue,
  saturation,
  lightnessMin,
  lightnessMax,
  onHueChange,
  onSaturationChange,
  onLightnessMinChange,
  onLightnessMaxChange,
}) => (
  <div className="space-y-3 p-3 bg-white/5 rounded-lg">
    <div className="flex items-center justify-between">
      <span className="text-sm text-white/80">{label}</span>
      <div
        className="w-8 h-8 rounded border border-white/20"
        style={{
          backgroundColor: `hsl(${hue}, ${saturation * 100}%, ${(lightnessMin + lightnessMax) / 2 * 100}%)`,
          boxShadow: `0 0 20px hsl(${hue}, ${saturation * 100}%, ${(lightnessMin + lightnessMax) / 2 * 100}%)`
        }}
      />
    </div>
    <HueSlider value={hue} onChange={onHueChange} />
    <SaturationSlider value={saturation} hue={hue} onChange={onSaturationChange} />
    <LightnessSlider label="最小亮度" value={lightnessMin} hue={hue} saturation={saturation} onChange={onLightnessMinChange} />
    <LightnessSlider label="最大亮度" value={lightnessMax} hue={hue} saturation={saturation} onChange={onLightnessMaxChange} />
  </div>
);

export const ParticleConfigPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>('bloom');
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [newEmotionName, setNewEmotionName] = useState('');

  const config = useParticleConfigStore();
  const { saveCustomEmotion, setCurrentEmotion } = useEmotionStore();

  const sections = [
    { id: 'bloom', label: 'Bloom 泛光', icon: '✨' },
    { id: 'particles', label: '粒子数量', icon: '🔢' },
    { id: 'text', label: '文字采样', icon: '📝' },
    { id: 'distribution', label: '粒子分布', icon: '📊' },
    { id: 'color', label: '颜色设置', icon: '🎨' },
    { id: 'size', label: '粒子大小', icon: '⚫' },
    { id: 'animation', label: '动画参数', icon: '🎬' },
  ];

  const toggleSection = (id: string) => {
    setActiveSection(activeSection === id ? null : id);
  };

  // 保存当前配置为情绪预设
  const handleSaveAsEmotion = () => {
    if (!newEmotionName.trim()) return;

    const emotionConfig = {
      particleCount: config.particleCount,
      canvasWidth: config.canvasWidth,
      canvasHeight: config.canvasHeight,
      fontSize: config.fontSize,
      fontSizeLarge: config.fontSizeLarge,
      fontSizeMedium: config.fontSizeMedium,
      fontSizeSmall: config.fontSizeSmall,
      brightnessThreshold: config.brightnessThreshold,
      pixelScale: config.pixelScale,
      textParticleRatio: config.textParticleRatio,
      scatterAmount: config.scatterAmount,
      zScatter: config.zScatter,
      haloRadiusMin: config.haloRadiusMin,
      haloRadiusMax: config.haloRadiusMax,
      haloZSpread: config.haloZSpread,
      textHue: config.textHue,
      textSaturation: config.textSaturation,
      textLightnessMin: config.textLightnessMin,
      textLightnessMax: config.textLightnessMax,
      haloHue: config.haloHue,
      haloSaturation: config.haloSaturation,
      haloLightnessMin: config.haloLightnessMin,
      haloLightnessMax: config.haloLightnessMax,
      textParticleSizeMin: config.textParticleSizeMin,
      textParticleSizeMax: config.textParticleSizeMax,
      haloParticleSizeMin: config.haloParticleSizeMin,
      haloParticleSizeMax: config.haloParticleSizeMax,
      bloomIntensity: config.bloomIntensity,
      bloomThreshold: config.bloomThreshold,
      bloomSmoothing: config.bloomSmoothing,
      bloomHeight: config.bloomHeight,
      particleOpacity: config.particleOpacity,
      transitionSpeed: config.transitionSpeed,
      rotationSpeed: config.rotationSpeed,
      skipInitialSphere: config.skipInitialSphere,
      // 动画参数
      noiseScale: 0.5,
      displacement: 0.2,
      speed: 0.1,
      shape: config.shape,
    };

    const newId = saveCustomEmotion(newEmotionName, emotionConfig);
    if (newId) {
      setCurrentEmotion(newId);
      setNewEmotionName('');
      setShowSaveDialog(false);
      alert(`情绪预设 "${newEmotionName}" 保存成功！`);
    }
  };

  return (
    <>
      {/* 悬浮按钮 */}
      <button
        onClick={() => setIsOpen(true)}
        className={cn(
          "fixed top-4 right-4 z-50 p-3 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white/80 hover:text-white hover:bg-black/80 transition-all duration-300 shadow-lg",
          isOpen && "opacity-0 pointer-events-none"
        )}
        title="粒子参数设置"
      >
        <Settings className="w-5 h-5" />
      </button>

      {/* 面板 */}
      <div
        className={cn(
          "fixed top-0 right-0 h-full w-80 bg-black/80 backdrop-blur-xl border-l border-white/10 z-50 transition-transform duration-300 overflow-hidden flex flex-col",
          isOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <Settings className="w-4 h-4" />
            粒子参数调试
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => config.resetToDefaults()}
              className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              title="重置默认值"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 保存为情绪预设按钮 */}
        <div className="p-4 border-b border-white/10">
          <button
            onClick={() => setShowSaveDialog(true)}
            className="w-full p-3 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 flex items-center justify-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            保存为情绪预设
          </button>
        </div>

        {/* 内容区域 */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {/* Bloom 设置 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('bloom')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">✨ Bloom 泛光</span>
              {activeSection === 'bloom' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'bloom' && (
              <div className="p-4 space-y-4">
                <Slider
                  label="强度 (Intensity)"
                  value={config.bloomIntensity}
                  min={0}
                  max={2}
                  step={0.1}
                  onChange={config.setBloomIntensity}
                />
                <Slider
                  label="阈值 (Threshold)"
                  value={config.bloomThreshold}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={config.setBloomThreshold}
                />
                <Slider
                  label="平滑度 (Smoothing)"
                  value={config.bloomSmoothing}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={config.setBloomSmoothing}
                />
                <Slider
                  label="高度 (Height)"
                  value={config.bloomHeight}
                  min={100}
                  max={1000}
                  step={50}
                  onChange={(v) => config.setBloom(config.bloomIntensity, config.bloomThreshold, config.bloomSmoothing, v)}
                  unit="px"
                />
              </div>
            )}
          </div>

          {/* 粒子数量 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('particles')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">🔢 粒子数量</span>
              {activeSection === 'particles' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'particles' && (
              <div className="p-4 space-y-4">
                <Slider
                  label="总粒子数"
                  value={config.particleCount}
                  min={100000}
                  max={1000000}
                  step={50000}
                  onChange={config.setParticleCount}
                  unit="个"
                />
                <div className="text-xs text-white/40">
                  当前: {(config.particleCount / 10000).toFixed(0)}万粒子
                </div>
                <Slider
                  label="文字主体比例"
                  value={config.textParticleRatio}
                  min={0.5}
                  max={1}
                  step={0.05}
                  onChange={config.setTextParticleRatio}
                  unit="%"
                />
              </div>
            )}
          </div>

          {/* 文字采样 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('text')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">📝 文字采样</span>
              {activeSection === 'text' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'text' && (
              <div className="p-4 space-y-4">
                <Slider
                  label="亮度阈值"
                  value={config.brightnessThreshold}
                  min={0}
                  max={255}
                  step={5}
                  onChange={config.setBrightnessThreshold}
                />
                <Slider
                  label="像素缩放"
                  value={config.pixelScale}
                  min={0.001}
                  max={0.02}
                  step={0.001}
                  onChange={config.setPixelScale}
                />
                <Slider
                  label="基础字号"
                  value={config.fontSize}
                  min={100}
                  max={400}
                  step={10}
                  onChange={(v) => config.setFontSizes(v, v * 2, v * 1.5, v * 0.8)}
                  unit="px"
                />
              </div>
            )}
          </div>

          {/* 粒子分布 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('distribution')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">📊 粒子分布</span>
              {activeSection === 'distribution' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'distribution' && (
              <div className="p-4 space-y-4">
                <Slider
                  label="散射程度"
                  value={config.scatterAmount}
                  min={0}
                  max={0.2}
                  step={0.01}
                  onChange={config.setScatterAmount}
                />
                <Slider
                  label="Z轴散射"
                  value={config.zScatter}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={config.setZScatter}
                />
                <Slider
                  label="光晕最小半径"
                  value={config.haloRadiusMin}
                  min={0}
                  max={3}
                  step={0.1}
                  onChange={(v) => config.setHaloRadius(v, config.haloRadiusMax)}
                />
                <Slider
                  label="光晕最大半径"
                  value={config.haloRadiusMax}
                  min={0.5}
                  max={5}
                  step={0.1}
                  onChange={(v) => config.setHaloRadius(config.haloRadiusMin, v)}
                />
                <Slider
                  label="光晕Z轴分布"
                  value={config.haloZSpread}
                  min={0}
                  max={5}
                  step={0.1}
                  onChange={config.setHaloZSpread}
                />
              </div>
            )}
          </div>

          {/* 颜色设置 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('color')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">🎨 颜色设置</span>
              {activeSection === 'color' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'color' && (
              <div className="p-4 space-y-4">
                <ColorPicker
                  label="文字主体颜色"
                  hue={config.textHue}
                  saturation={config.textSaturation}
                  lightnessMin={config.textLightnessMin}
                  lightnessMax={config.textLightnessMax}
                  onHueChange={(h) => config.setTextColor(h, config.textSaturation, config.textLightnessMin, config.textLightnessMax)}
                  onSaturationChange={(s) => config.setTextColor(config.textHue, s, config.textLightnessMin, config.textLightnessMax)}
                  onLightnessMinChange={(l) => config.setTextColor(config.textHue, config.textSaturation, l, config.textLightnessMax)}
                  onLightnessMaxChange={(l) => config.setTextColor(config.textHue, config.textSaturation, config.textLightnessMin, l)}
                />
                <ColorPicker
                  label="光晕颜色"
                  hue={config.haloHue}
                  saturation={config.haloSaturation}
                  lightnessMin={config.haloLightnessMin}
                  lightnessMax={config.haloLightnessMax}
                  onHueChange={(h) => config.setHaloColor(h, config.haloSaturation, config.haloLightnessMin, config.haloLightnessMax)}
                  onSaturationChange={(s) => config.setHaloColor(config.haloHue, s, config.haloLightnessMin, config.haloLightnessMax)}
                  onLightnessMinChange={(l) => config.setHaloColor(config.haloHue, config.haloSaturation, l, config.haloLightnessMax)}
                  onLightnessMaxChange={(l) => config.setHaloColor(config.haloHue, config.haloSaturation, config.haloLightnessMin, l)}
                />
              </div>
            )}
          </div>

          {/* 粒子大小 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('size')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">⚫ 粒子大小</span>
              {activeSection === 'size' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'size' && (
              <div className="p-4 space-y-4">
                <Slider
                  label="文字粒子最小"
                  value={config.textParticleSizeMin}
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  onChange={(v) => config.setParticleSizes(v, config.textParticleSizeMax, config.haloParticleSizeMin, config.haloParticleSizeMax)}
                />
                <Slider
                  label="文字粒子最大"
                  value={config.textParticleSizeMax}
                  min={0.1}
                  max={1}
                  step={0.05}
                  onChange={(v) => config.setParticleSizes(config.textParticleSizeMin, v, config.haloParticleSizeMin, config.haloParticleSizeMax)}
                />
                <Slider
                  label="光晕粒子最小"
                  value={config.haloParticleSizeMin}
                  min={0.02}
                  max={0.2}
                  step={0.01}
                  onChange={(v) => config.setParticleSizes(config.textParticleSizeMin, config.textParticleSizeMax, v, config.haloParticleSizeMax)}
                />
                <Slider
                  label="光晕粒子最大"
                  value={config.haloParticleSizeMax}
                  min={0.05}
                  max={0.3}
                  step={0.01}
                  onChange={(v) => config.setParticleSizes(config.textParticleSizeMin, config.textParticleSizeMax, config.haloParticleSizeMin, v)}
                />
              </div>
            )}
          </div>

          {/* 动画参数 */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('animation')}
              className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
            >
              <span className="text-white/80 text-sm">🎬 动画参数</span>
              {activeSection === 'animation' ? <ChevronUp className="w-4 h-4 text-white/60" /> : <ChevronDown className="w-4 h-4 text-white/60" />}
            </button>
            {activeSection === 'animation' && (
              <div className="p-4 space-y-4">
                <Slider
                  label="过渡速度"
                  value={config.transitionSpeed}
                  min={0.01}
                  max={0.5}
                  step={0.01}
                  onChange={config.setTransitionSpeed}
                />
                <Slider
                  label="旋转速度"
                  value={config.rotationSpeed}
                  min={0}
                  max={0.1}
                  step={0.005}
                  onChange={config.setRotationSpeed}
                />
                <Slider
                  label="粒子透明度"
                  value={config.particleOpacity}
                  min={0.1}
                  max={1}
                  step={0.05}
                  onChange={config.setParticleOpacity}
                />
                {/* 跳过初始球体开关 */}
                <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                  <div className="flex flex-col">
                    <span className="text-xs text-white/80">跳过初始球体</span>
                    <span className="text-xs text-white/40">粒子直接显示为文字形状</span>
                  </div>
                  <button
                    onClick={() => config.setSkipInitialSphere(!config.skipInitialSphere)}
                    className={cn(
                      "w-12 h-6 rounded-full transition-colors relative",
                      config.skipInitialSphere ? "bg-blue-500" : "bg-white/20"
                    )}
                  >
                    <div
                      className={cn(
                        "w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform",
                        config.skipInitialSphere ? "translate-x-6" : "translate-x-0.5"
                      )}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 底部提示 */}
        <div className="p-4 border-t border-white/10 text-xs text-white/40">
          提示：修改粒子数量后需要刷新页面生效
        </div>
      </div>

      {/* 保存对话框 */}
      {showSaveDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center">
          <div className="bg-black/90 border border-white/20 rounded-xl p-6 w-80">
            <h3 className="text-white font-semibold mb-4">保存为情绪预设</h3>
            <p className="text-xs text-white/50 mb-4">
              将当前所有粒子参数保存为新的情绪预设，之后可以在情绪面板中切换使用。
            </p>
            <input
              type="text"
              value={newEmotionName}
              onChange={(e) => setNewEmotionName(e.target.value)}
              placeholder="输入预设名称（如：我的自定义）"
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
                onClick={handleSaveAsEmotion}
                disabled={!newEmotionName.trim()}
                className="flex-1 p-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
