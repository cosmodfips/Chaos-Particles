import { create } from 'zustand';
import { SearchResult, LyricLine } from '../utils/music/NeteaseAPI';
import { findCurrentLyric, mergeTranslation } from '../utils/music/LRCParser';
import { getLyric, getPlayUrl } from '../utils/music/NeteaseAPI';
import { audioAnalyzer } from '../utils/audio';

interface MusicState {
  currentSong: SearchResult | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  lyricLines: LyricLine[];
  currentLyric: string;
  currentLyricIndex: number;
  audioElement: HTMLAudioElement | null;
  audioSourceConnected: boolean;
  loading: boolean;
  error: string | null;

  playSong: (song: SearchResult) => Promise<void>;
  pause: () => void;
  resume: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  updateTime: () => void;
  stop: () => void;
}

export const useMusicStore = create<MusicState>((set, get) => {
  let rafId: number | null = null;

  function startTick() {
    if (rafId !== null) return;
    function tick() {
      const { audioElement, lyricLines } = get();
      if (audioElement) {
        const currentTime = audioElement.currentTime;
        const lyric = findCurrentLyric(lyricLines, currentTime);
        const text = lyric?.text || '';
        set({
          currentTime,
          currentLyric: text,
          currentLyricIndex: lyric ? lyricLines.indexOf(lyric) : -1,
        });
      }
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
  }

  function stopTick() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    currentSong: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    lyricLines: [],
    currentLyric: '',
    currentLyricIndex: -1,
    audioElement: null,
    audioSourceConnected: false,
    loading: false,
    error: null,

    playSong: async (song: SearchResult) => {
      set({ loading: true, error: null });
      try {
        const { audioElement: existingAudio, audioSourceConnected } = get();

        if (existingAudio) {
          existingAudio.pause();
          existingAudio.src = '';
        }

        const [playUrl, lyricData] = await Promise.all([
          getPlayUrl(song.id),
          getLyric(song.id),
        ]);

        if (!playUrl) {
          set({ loading: false, error: '无法获取播放地址，该歌曲可能需要VIP' });
          return;
        }

        const mergedLyrics = mergeTranslation(lyricData.lrc, lyricData.tlyric);

        let audio = existingAudio;
        if (!audio) {
          audio = new Audio();
          audio.crossOrigin = 'anonymous';
          audio.volume = get().volume;

          audio.addEventListener('ended', () => {
            set({ isPlaying: false });
            stopTick();
          });

          audio.addEventListener('loadedmetadata', () => {
            set({ duration: audio.duration });
          });

          set({ audioElement: audio });
        }

        audio.src = playUrl;

        if (!audioSourceConnected) {
          try {
            const ctx = audioAnalyzer['audioContext'] || new (window.AudioContext || (window as any).webkitAudioContext)();
            if (!audioAnalyzer['audioContext']) {
              (audioAnalyzer as any).audioContext = ctx;
            }
            const source = ctx.createMediaElementSource(audio);
            const analyzer = ctx.createAnalyser();
            analyzer.fftSize = 512;
            analyzer.smoothingTimeConstant = 0.8;
            source.connect(analyzer);
            analyzer.connect(ctx.destination);
            (audioAnalyzer as any).analyzer = analyzer;
            (audioAnalyzer as any).dataArray = new Uint8Array(analyzer.frequencyBinCount);
            set({ audioSourceConnected: true });
          } catch (e) {
            console.warn('Audio source already connected or context error:', e);
          }
        }

        await audio.play();
        set({
          currentSong: song,
          isPlaying: true,
          currentTime: 0,
          lyricLines: mergedLyrics,
          currentLyric: mergedLyrics.length > 0 ? mergedLyrics[0].text : '',
          currentLyricIndex: 0,
          loading: false,
        });
        startTick();
      } catch (err: any) {
        set({ loading: false, error: err.message || '播放失败' });
      }
    },

    pause: () => {
      const { audioElement } = get();
      if (audioElement) {
        audioElement.pause();
        set({ isPlaying: false });
        stopTick();
      }
    },

    resume: () => {
      const { audioElement } = get();
      if (audioElement) {
        audioElement.play();
        set({ isPlaying: true });
        startTick();
      }
    },

    seek: (time: number) => {
      const { audioElement } = get();
      if (audioElement) {
        audioElement.currentTime = time;
        set({ currentTime: time });
      }
    },

    setVolume: (vol: number) => {
      const { audioElement } = get();
      if (audioElement) {
        audioElement.volume = vol;
      }
      set({ volume: vol });
    },

    updateTime: () => {
      const { audioElement, lyricLines } = get();
      if (audioElement) {
        const currentTime = audioElement.currentTime;
        const lyric = findCurrentLyric(lyricLines, currentTime);
        set({
          currentTime,
          currentLyric: lyric?.text || '',
          currentLyricIndex: lyric ? lyricLines.indexOf(lyric) : -1,
        });
      }
    },

    stop: () => {
      const { audioElement } = get();
      if (audioElement) {
        audioElement.pause();
        audioElement.src = '';
      }
      stopTick();
      set({
        currentSong: null,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        lyricLines: [],
        currentLyric: '',
        currentLyricIndex: -1,
      });
    },
  };
});
