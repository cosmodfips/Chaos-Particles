const API_BASE = import.meta.env.VITE_NETEASE_API_URL || 'http://localhost:3000';

export interface SearchResult {
  id: number;
  name: string;
  artists: { id: number; name: string }[];
  album: { id: number; name: string; picUrl: string };
  duration: number;
}

export interface LyricLine {
  time: number;
  text: string;
  translation?: string;
}

export interface SongDetail {
  id: number;
  name: string;
  artists: { id: number; name: string }[];
  album: { id: number; name: string; picUrl: string };
  duration: number;
}

async function request<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const url = new URL(path, API_BASE);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export async function searchSongs(keyword: string, limit = 20, offset = 0): Promise<SearchResult[]> {
  let songs: any[] = [];
  try {
    const data = await request<any>('/cloudsearch', { keywords: keyword, limit, offset, type: 1 });
    songs = data?.result?.songs || [];
  } catch {
    const data = await request<any>('/search', { keywords: keyword, limit, offset, type: 1 });
    songs = data?.result?.songs || [];
  }
  return songs.map((s: any) => ({
    id: s.id,
    name: s.name,
    artists: (s.ar || s.artists || []).map((a: any) => ({ id: a.id, name: a.name })),
    album: {
      id: s.al?.id || s.album?.id || 0,
      name: s.al?.name || s.album?.name || '',
      picUrl: s.al?.picUrl || s.album?.picUrl || '',
    },
    duration: s.dt || s.duration || 0,
  }));
}

export async function getLyric(songId: number): Promise<{ lrc: LyricLine[]; tlyric: LyricLine[] }> {
  const data = await request<any>('/lyric', { id: songId });
  const lrc = parseRawLRC(data?.lrc?.lyric || '');
  const tlyric = parseRawLRC(data?.tlyric?.lyric || '');
  return { lrc, tlyric };
}

export async function getPlayUrl(songId: number): Promise<string> {
  try {
    const data = await request<any>('/song/url', { id: songId });
    return data?.data?.[0]?.url || '';
  } catch {
    return '';
  }
}

export async function getSongDetail(songId: number): Promise<SongDetail | null> {
  const data = await request<any>('/song/detail', { ids: songId });
  const s = data?.songs?.[0];
  if (!s) return null;
  return {
    id: s.id,
    name: s.name,
    artists: (s.ar || []).map((a: any) => ({ id: a.id, name: a.name })),
    album: {
      id: s.al?.id || 0,
      name: s.al?.name || '',
      picUrl: s.al?.picUrl || '',
    },
    duration: s.dt || 0,
  };
}

function parseRawLRC(raw: string): LyricLine[] {
  if (!raw) return [];
  const lines = raw.split('\n');
  const result: LyricLine[] = [];
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/g;

  for (const line of lines) {
    const times: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = timeRegex.exec(line)) !== null) {
      const min = parseInt(match[1]);
      const sec = parseInt(match[2]);
      const ms = match[3].length === 2 ? parseInt(match[3]) * 10 : parseInt(match[3]);
      times.push(min * 60 + sec + ms / 1000);
    }
    const text = line.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, '').trim();
    if (text.length === 0) continue;
    for (const time of times) {
      result.push({ time, text });
    }
  }
  result.sort((a, b) => a.time - b.time);
  return result;
}
