import React, { useEffect, useState, useRef } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useEmotionStore } from '../store/useEmotionStore';
import { audioAnalyzer } from '../utils/audio';
import { siliconFlowASR, browserASR, ASRProvider, ASRResult } from '../utils/asr';
import { tts } from '../utils/tts';
import { Mic, MicOff, MessageSquare, ChevronDown, ChevronUp, Volume2, MonitorPlay, AlertCircle, Heart } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs: (string | undefined | null | false)[]) => twMerge(clsx(inputs));

// ASR 服务类型
type ASRServiceType = 'browser' | 'siliconflow';

interface ControlPanelProps {
  onOpenEmotionPanel: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ onOpenEmotionPanel }) => {
  const audioSource = useAppStore(state => state.audioSource);
  const setAudioSource = useAppStore(state => state.setAudioSource);
  const asrText = useAppStore(state => state.asrText);
  const setAsrText = useAppStore(state => state.setAsrText);
  const asrModel = useAppStore(state => state.asrModel);
  const setAsrModel = useAppStore(state => state.setAsrModel);

  // 获取当前情绪
  const currentEmotion = useEmotionStore(state => state.getCurrentEmotion());

  const [isVisible, setIsVisible] = useState(true);
  const [ttsInput, setTtsInput] = useState('');
  const [asrService, setAsrService] = useState<ASRServiceType>('siliconflow');
  const [asrError, setAsrError] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  
  // 使用 ref 存储当前的 ASR 提供者
  const currentASRRef = useRef<ASRProvider | null>(null);

  // 检查硅基流动是否可用
  const isSiliconFlowAvailable = siliconFlowASR.isSupported();

  // 处理 ASR 结果
  const handleASRResult = (result: ASRResult) => {
    if (result.text && result.text.trim().length > 0) {
      // 限制长度以防止挤爆粒子系统，但保留更多字符
      const maxLength = 20;
      let displayText = result.text.trim();
      if (displayText.length > maxLength) {
        displayText = displayText.substring(displayText.length - maxLength);
      }
      setAsrText(displayText);
      setAsrError('');
    }
  };

  useEffect(() => {
    // 初始化 ASR 回调
    browserASR.setCallback(handleASRResult);
    siliconFlowASR.setCallback(handleASRResult);

    return () => {
      browserASR.destroy();
      siliconFlowASR.destroy();
      if (currentASRRef.current) {
        currentASRRef.current.destroy();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setAsrText]);

  // 获取当前使用的 ASR 提供者
  const getASRProvider = (): ASRProvider => {
    if (asrService === 'siliconflow' && isSiliconFlowAvailable) {
      return siliconFlowASR;
    }
    return browserASR;
  };

  const toggleMicAudio = async () => {
    if (audioSource !== 'mic') {
      try {
        setAsrError('');
        await audioAnalyzer.initMic();
        
        // 停止之前的 ASR
        if (currentASRRef.current) {
          currentASRRef.current.stop();
        }
        
        // 获取音频流
        const stream = audioAnalyzer.getStream();
        if (!stream) {
          throw new Error('无法获取麦克风音频流');
        }
        
        // 启动新的 ASR
        const provider = getASRProvider();
        currentASRRef.current = provider;
        await provider.start(stream);
        
        setAudioSource('mic');
        setIsListening(true);
      } catch (err) {
        console.error('Error accessing microphone:', err);
        setAsrError(err instanceof Error ? err.message : '无法访问麦克风');
        setIsListening(false);
      }
    } else {
      // 停止 ASR
      if (currentASRRef.current) {
        currentASRRef.current.stop();
        currentASRRef.current = null;
      }
      audioAnalyzer.destroy();
      setAudioSource('none');
      setIsListening(false);
    }
  };

  const toggleSystemAudio = async () => {
    if (audioSource !== 'system') {
      try {
        setAsrError('');
        await audioAnalyzer.initSystem();
        setAudioSource('system');
      } catch (err) {
        console.error('Error accessing system audio:', err);
        setAsrError(err instanceof Error ? err.message : '无法获取系统音频');
      }
    } else {
      audioAnalyzer.destroy();
      setAudioSource('none');
    }
  };

  const handleTTS = () => {
    if (ttsInput.trim()) {
      // 限制长度
      const maxLength = 20;
      let displayText = ttsInput.trim();
      if (displayText.length > maxLength) {
        displayText = displayText.substring(displayText.length - maxLength);
      }
      
      setAsrText(displayText);
      tts.speak(displayText);
      setTtsInput('');
    }
  };

  return (
    <div className="pointer-events-none absolute bottom-0 left-0 right-0 flex flex-col items-center justify-end pb-8 px-4">
      
      <div className={cn(
        "pointer-events-auto w-full max-w-2xl bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6 transition-all duration-500 shadow-2xl",
        isVisible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
      )}>
        <button 
          onClick={() => setIsVisible(false)}
          className="absolute top-4 right-4 text-white/30 hover:text-white/80 transition-colors p-1"
          title="隐藏控制台"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center gap-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white tracking-widest uppercase mb-1">CHAOS VISUALIZER</h1>
            <p className="text-xs text-white/50 tracking-wider">3D AUDIO REACTIVE PARTICLE SYSTEM</p>
          </div>

          <div className="flex items-center gap-4 w-full justify-center">
            <button
              onClick={toggleMicAudio}
              className={cn(
                "group relative flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full font-medium tracking-wide transition-all duration-300",
                audioSource === 'mic' 
                  ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-[0_0_20px_rgba(0,136,255,0.4)]" 
                  : "bg-white/5 text-white/70 border border-white/20 hover:bg-white/10 hover:text-white"
              )}
            >
              {audioSource === 'mic' ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              <span>麦克风 (ASR)</span>
              
              {audioSource === 'mic' && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
              )}
            </button>

            <button
              onClick={toggleSystemAudio}
              className={cn(
                "group relative flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full font-medium tracking-wide transition-all duration-300",
                audioSource === 'system' 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]" 
                  : "bg-white/5 text-white/70 border border-white/20 hover:bg-white/10 hover:text-white"
              )}
              title="获取系统播放的音频 (如音乐播放器)"
            >
              <MonitorPlay className="w-5 h-5" />
              <span>本地系统音频</span>
              
              {audioSource === 'system' && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
              )}
            </button>
          </div>

          <div className="w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent my-2" />

          {/* 语音与文字交互区域 */}
          <div className="w-full flex flex-col gap-4">
            
            {/* ASR 服务选择 - 仅在麦克风模式下显示 */}
            {audioSource === 'mic' && (
              <div className="w-full flex items-center gap-2 mb-2">
                <span className="text-white/50 text-xs shrink-0">ASR服务:</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setAsrService('siliconflow')}
                    disabled={!isSiliconFlowAvailable}
                    className={cn(
                      "px-3 py-1 rounded text-xs transition-all",
                      asrService === 'siliconflow'
                        ? "bg-blue-500/30 text-blue-300 border border-blue-500/50"
                        : "bg-white/5 text-white/50 border border-white/10",
                      !isSiliconFlowAvailable && "opacity-50 cursor-not-allowed"
                    )}
                    title={isSiliconFlowAvailable ? '硅基流动 ASR (推荐)' : '请先配置 API Key'}
                  >
                    硅基流动
                  </button>
                  <button
                    onClick={() => setAsrService('browser')}
                    className={cn(
                      "px-3 py-1 rounded text-xs transition-all",
                      asrService === 'browser'
                        ? "bg-green-500/30 text-green-300 border border-green-500/50"
                        : "bg-white/5 text-white/50 border border-white/10"
                    )}
                    title="浏览器原生 ASR"
                  >
                    浏览器原生
                  </button>
                </div>
                {!isSiliconFlowAvailable && (
                  <span className="text-amber-400/70 text-xs">(未配置 API Key)</span>
                )}
              </div>
            )}

            {/* ASR 模型配置 - 系统音频模式 */}
            {audioSource === 'system' && (
              <div className="w-full flex items-center gap-2 mb-2">
                <span className="text-white/50 text-xs shrink-0">云端模型:</span>
                <input 
                  type="text" 
                  value={asrModel}
                  onChange={(e) => setAsrModel(e.target.value)}
                  placeholder="例如: FunAudioLLM/SenseVoiceSmall" 
                  className="flex-1 bg-white/5 border border-white/10 rounded px-3 py-1 text-white text-xs focus:outline-none focus:border-white/30"
                />
              </div>
            )}

            {/* ASR 错误提示 */}
            {asrError && (
              <div className="w-full flex items-center gap-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded-lg">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-red-300 text-xs">{asrError}</span>
              </div>
            )}

            {/* ASR 实时显示 */}
            {isListening && (
              <div className="w-full flex flex-col items-center justify-center min-h-[40px]">
                <div className="flex items-center gap-2 text-white/50 text-xs mb-1">
                    <MessageSquare className="w-3 h-3" />
                    <span>实时语音识别 (ASR)</span>
                    <span className={cn(
                      "w-2 h-2 rounded-full",
                      asrService === 'siliconflow' ? "bg-blue-400" : "bg-green-400"
                    )} />
                </div>
                <p className="text-white text-lg font-bold tracking-widest text-center animate-pulse">
                  {asrText}
                </p>
              </div>
            )}

            {/* TTS 文字输入转语音 */}
            <div className="w-full flex items-center gap-2">
              <input 
                type="text" 
                value={ttsInput}
                onChange={(e) => setTtsInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTTS()}
                placeholder="输入文字，点击朗读让粒子附身..." 
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all placeholder:text-white/20"
              />
              <button 
                onClick={handleTTS}
                className="bg-white/10 hover:bg-white/20 text-white px-5 py-3 rounded-xl text-sm flex items-center gap-2 border border-white/10 transition-colors shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>系统朗读 (TTS)</span>
              </button>
            </div>
          </div>

          <div className="w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent my-2" />

          {/* 情绪预设按钮 */}
          <div className="w-full flex items-center justify-center gap-4">
            <button
              onClick={onOpenEmotionPanel}
              className={cn(
                "flex items-center gap-3 px-6 py-3 rounded-xl border transition-all duration-300",
                "bg-white/5 border-white/20 hover:bg-white/10 hover:border-white/40 text-white"
              )}
            >
              <Heart className="w-5 h-5" />
              <div className="text-left">
                <div className="text-sm font-medium">{currentEmotion.name}</div>
                <div className="text-xs text-white/50">点击切换情绪预设</div>
              </div>
            </button>
          </div>

        </div>
      </div>

      {/* 底部悬浮展开按钮 (当面板隐藏时显示) */}
      <button 
        onClick={() => setIsVisible(true)}
        className={cn(
          "pointer-events-auto absolute bottom-8 text-white/60 hover:text-white bg-black/60 backdrop-blur-md p-3 rounded-full border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.1)] transition-all duration-500 hover:scale-110",
          !isVisible ? "translate-y-0 opacity-100" : "translate-y-10 opacity-0 pointer-events-none"
        )}
        title="展开控制台"
      >
        <ChevronUp className="w-6 h-6" />
      </button>

    </div>
  );
};
