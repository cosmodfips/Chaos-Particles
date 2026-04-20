import { LyricLine } from './NeteaseAPI';

export function findCurrentLyric(lines: LyricLine[], currentTime: number): LyricLine | null {
  if (lines.length === 0) return null;
  if (currentTime < lines[0].time) return null;

  for (let i = lines.length - 1; i >= 0; i--) {
    if (currentTime >= lines[i].time) {
      return lines[i];
    }
  }
  return null;
}

export function findCurrentLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  if (currentTime < lines[0].time) return -1;

  for (let i = lines.length - 1; i >= 0; i--) {
    if (currentTime >= lines[i].time) {
      return i;
    }
  }
  return -1;
}

export function mergeTranslation(lrc: LyricLine[], tlyric: LyricLine[]): LyricLine[] {
  if (tlyric.length === 0) return lrc;

  const tMap = new Map<number, string>();
  for (const t of tlyric) {
    const key = Math.round(t.time * 100);
    tMap.set(key, t.text);
  }

  return lrc.map((line) => {
    const key = Math.round(line.time * 100);
    const translation = tMap.get(key);
    return translation ? { ...line, translation } : line;
  });
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
