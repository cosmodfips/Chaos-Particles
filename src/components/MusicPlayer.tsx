import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useMusicStore } from '../store/useMusicStore';
import { useAppStore } from '../store/useAppStore';
import { searchSongs, SearchResult } from '../utils/music/NeteaseAPI';
import { formatTime } from '../utils/music/LRCParser';
import { Search, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, X, Music, ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs: (string | undefined | null | false)[]) => twMerge(clsx(inputs));

export const MusicPlayer: React.FC = () => {
  const {
    currentSong, isPlaying, currentTime, duration, volume,
    lyricLines, currentLyric, currentLyricIndex,
    loading, error,
    playSong, pause, resume, seek, setVolume, stop,
  } = useMusicStore();

  const setAsrText = useAppStore(state => state.setAsrText);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const lyricListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentLyric) {
      setAsrText(currentLyric);
    }
  }, [currentLyric, setAsrText]);

  useEffect(() => {
    if (lyricListRef.current && currentLyricIndex >= 0) {
      const activeLine = lyricListRef.current.children[currentLyricIndex] as HTMLElement;
      if (activeLine) {
        activeLine.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentLyricIndex]);

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const results = await searchSongs(searchQuery.trim());
      setSearchResults(results);
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setSearching(false);
    }
  }, [searchQuery]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    seek(ratio * duration);
  };

  const formatDuration = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return formatTime(s);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 text-white/80 hover:bg-white/20 transition-all"
      >
        <Music className="w-4 h-4" />
        <span className="text-sm">
          {currentSong ? `${currentSong.name} - ${currentSong.artists.map(a => a.name).join('/')}` : '音乐播放器'}
        </span>
        {isPlaying && <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-40 w-80 bg-black/80 backdrop-blur-xl rounded-2xl border border-white/15 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-medium text-white/90">音乐播放器</span>
          {loading && <span className="text-xs text-blue-400 animate-pulse">加载中...</span>}
        </div>
        <button onClick={() => setIsOpen(false)} className="text-white/50 hover:text-white/80 transition-colors">
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* Search */}
      <div className="px-4 py-3 border-b border-white/10">
        <div className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="搜索歌曲..."
            className="flex-1 px-3 py-1.5 bg-white/10 rounded-lg text-sm text-white placeholder-white/40 outline-none focus:ring-1 focus:ring-blue-400/50"
          />
          <button
            onClick={handleSearch}
            disabled={searching}
            className="px-3 py-1.5 bg-blue-500/80 hover:bg-blue-500 rounded-lg text-white text-sm transition-colors disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-red-500/20 text-red-300 text-xs">
          {error}
        </div>
      )}

      {/* Search Results */}
      {searchResults.length > 0 && (
        <div className="max-h-40 overflow-y-auto border-b border-white/10">
          {searchResults.map((song) => (
            <button
              key={song.id}
              onClick={() => { playSong(song); setSearchResults([]); setSearchQuery(''); }}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-white/10 transition-colors",
                currentSong?.id === song.id && "bg-blue-500/20"
              )}
            >
              {song.album.picUrl && (
                <img src={song.album.picUrl} alt="" className="w-8 h-8 rounded object-cover" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white/90 truncate">{song.name}</div>
                <div className="text-xs text-white/50 truncate">
                  {song.artists.map(a => a.name).join(' / ')}
                </div>
              </div>
              <span className="text-xs text-white/30">{formatDuration(song.duration)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Now Playing */}
      {currentSong && (
        <div className="px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            {currentSong.album.picUrl && (
              <img
                src={currentSong.album.picUrl}
                alt=""
                className={cn(
                  "w-10 h-10 rounded-lg object-cover shadow-lg",
                  isPlaying && "animate-spin-slow"
                )}
                style={{ animationDuration: '8s' }}
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-sm text-white/90 truncate font-medium">{currentSong.name}</div>
              <div className="text-xs text-white/50 truncate">
                {currentSong.artists.map(a => a.name).join(' / ')}
              </div>
            </div>
            <button onClick={stop} className="text-white/40 hover:text-red-400 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress Bar */}
          <div
            ref={progressRef}
            onClick={handleProgressClick}
            className="w-full h-1.5 bg-white/10 rounded-full cursor-pointer mb-2 group"
          >
            <div
              className="h-full bg-blue-400 rounded-full relative transition-all"
              style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-blue-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>

          {/* Time */}
          <div className="flex justify-between text-xs text-white/40 mb-3">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-4 mb-3">
            <button
              onClick={() => seek(Math.max(0, currentTime - 10))}
              className="text-white/60 hover:text-white transition-colors"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              onClick={isPlaying ? pause : resume}
              className="w-10 h-10 flex items-center justify-center bg-blue-500 hover:bg-blue-400 rounded-full text-white transition-colors"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <button
              onClick={() => seek(Math.min(duration, currentTime + 10))}
              className="text-white/60 hover:text-white transition-colors"
            >
              <SkipForward className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1 ml-2">
              <button
                onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
                className="text-white/60 hover:text-white transition-colors"
              >
                {volume > 0 ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-16 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>

          {/* Current Lyric Display */}
          {currentLyric && (
            <div className="text-center py-2 px-3 bg-white/5 rounded-lg mb-2">
              <p className="text-sm text-white/90 font-medium">{currentLyric}</p>
              {lyricLines[currentLyricIndex]?.translation && (
                <p className="text-xs text-white/50 mt-1">{lyricLines[currentLyricIndex].translation}</p>
              )}
            </div>
          )}

          {/* Lyrics Toggle */}
          {lyricLines.length > 0 && (
            <>
              <button
                onClick={() => setLyricsOpen(!lyricsOpen)}
                className="w-full text-center text-xs text-white/40 hover:text-white/60 py-1 transition-colors"
              >
                {lyricsOpen ? '收起歌词' : '展开歌词'}
              </button>

              {lyricsOpen && (
                <div
                  ref={lyricListRef}
                  className="max-h-32 overflow-y-auto mt-1 space-y-0.5 scroll-smooth"
                >
                  {lyricLines.map((line, i) => (
                    <div
                      key={i}
                      className={cn(
                        "text-xs py-0.5 px-2 rounded transition-all",
                        i === currentLyricIndex
                          ? "text-blue-300 bg-blue-500/20 font-medium"
                          : "text-white/30 hover:text-white/50"
                      )}
                    >
                      {line.text}
                      {line.translation && (
                        <span className="text-white/20 ml-1">{line.translation}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Empty State */}
      {!currentSong && searchResults.length === 0 && (
        <div className="px-4 py-8 text-center">
          <Music className="w-8 h-8 text-white/20 mx-auto mb-2" />
          <p className="text-xs text-white/40">搜索歌曲开始播放</p>
          <p className="text-xs text-white/25 mt-1">歌词将同步显示为粒子文字</p>
        </div>
      )}
    </div>
  );
};
