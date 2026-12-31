import { Difficulty, Lang, MapPresetId } from './types';

export interface SavedPrefs {
  playerName: string;
  avatarId: string;
  avatarPhoto: string;
  favoriteIso: string;
  favoriteMap: MapPresetId;
  lang: Lang;
  muted: boolean;
  difficulty: Difficulty;
  wins: number;
  matches: number;
  bestWorldPct: number;
  totalConquered: number;
}

const KEY = 'worldball_conquest_prefs_v1';

const DEFAULT_PREFS: SavedPrefs = {
  playerName: 'Commander',
  avatarId: 'emperor',
  avatarPhoto: '',
  favoriteIso: '860',
  favoriteMap: 'world',
  lang: 'uz',
  muted: false,
  difficulty: 'normal',
  wins: 0,
  matches: 0,
  bestWorldPct: 0,
  totalConquered: 0,
};

export function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(partial: Partial<SavedPrefs>): SavedPrefs {
  const next = { ...loadPrefs(), ...partial };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}
