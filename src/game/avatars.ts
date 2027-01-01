import { Lang } from './types';

export interface AvatarDef {
  id: string;
  label: Record<Lang, string>;
  emoji: string;
  bgFrom: string;
  bgTo: string;
  ring: string;
}

export const CUSTOM_AVATARS: AvatarDef[] = [
  { id: 'emperor', label: { uz: 'Imperator', en: 'Emperor' }, emoji: '👑', bgFrom: '#b45309', bgTo: '#f59e0b', ring: '#fde68a' },
  { id: 'sultan', label: { uz: 'Sulton', en: 'Sultan' }, emoji: '🕌', bgFrom: '#0f766e', bgTo: '#14b8a6', ring: '#99f6e4' },
  { id: 'knight', label: { uz: 'Ritsar', en: 'Knight' }, emoji: '🛡️', bgFrom: '#334155', bgTo: '#64748b', ring: '#e2e8f0' },
  { id: 'commander', label: { uz: 'Sarkarda', en: 'General' }, emoji: '⚔️', bgFrom: '#991b1b', bgTo: '#ef4444', ring: '#fecaca' },
  { id: 'admiral', label: { uz: 'Admiral', en: 'Admiral' }, emoji: '⚓', bgFrom: '#1e3a8a', bgTo: '#3b82f6', ring: '#bfdbfe' },
  { id: 'pilot', label: { uz: 'Uchuvchi', en: 'Pilot' }, emoji: '🛩️', bgFrom: '#0369a1', bgTo: '#38bdf8', ring: '#bae6fd' },
  { id: 'pharaoh', label: { uz: 'Fir’avn', en: 'Pharaoh' }, emoji: '🏛️', bgFrom: '#78350f', bgTo: '#d97706', ring: '#fef08a' },
  { id: 'viking', label: { uz: 'Viking', en: 'Viking' }, emoji: '🪓', bgFrom: '#1e293b', bgTo: '#475569', ring: '#38bdf8' },
  { id: 'samurai', label: { uz: 'Samuray', en: 'Samurai' }, emoji: '⛩️', bgFrom: '#881337', bgTo: '#e11d48', ring: '#fecdd3' },
  { id: 'spy', label: { uz: 'Josus', en: 'Spy' }, emoji: '🕵️', bgFrom: '#09090b', bgTo: '#3f3f46', ring: '#a1a1aa' },
  { id: 'astronaut', label: { uz: 'Kosmonavt', en: 'Astronaut' }, emoji: '🚀', bgFrom: '#312e81', bgTo: '#6366f1', ring: '#c7d2fe' },
  { id: 'scholar', label: { uz: 'Olim', en: 'Scholar' }, emoji: '📜', bgFrom: '#4c1d95', bgTo: '#8b5cf6', ring: '#ddd6fe' },
  { id: 'falcon', label: { uz: 'Lochin', en: 'Falcon' }, emoji: '🦅', bgFrom: '#14532d', bgTo: '#22c55e', ring: '#bbf7d0' },
  { id: 'lion', label: { uz: 'Sher', en: 'Lion' }, emoji: '🦁', bgFrom: '#9a3412', bgTo: '#f97316', ring: '#fed7aa' },
  { id: 'wolf', label: { uz: 'Bo‘ri', en: 'Wolf' }, emoji: '🐺', bgFrom: '#1f2937', bgTo: '#6b7280', ring: '#cbd5e1' },
  { id: 'dragon', label: { uz: 'Ajdaho', en: 'Dragon' }, emoji: '🐉', bgFrom: '#7f1d1d', bgTo: '#dc2626', ring: '#fde047' },
  { id: 'tiger', label: { uz: 'Yo‘lbars', en: 'Tiger' }, emoji: '🐯', bgFrom: '#c2410c', bgTo: '#fb923c', ring: '#ffedd5' },
  { id: 'wizard', label: { uz: 'Donishmand', en: 'Mage' }, emoji: '🔮', bgFrom: '#581c87', bgTo: '#a855f7', ring: '#f3e8ff' },
  { id: 'gladiator', label: { uz: 'Gladiator', en: 'Gladiator' }, emoji: '🏹', bgFrom: '#713f12', bgTo: '#eab308', ring: '#fef9c3' },
  { id: 'captain', label: { uz: 'Kapitan', en: 'Captain' }, emoji: '🎖️', bgFrom: '#065f46', bgTo: '#10b981', ring: '#a7f3d0' },
];

export const VALID_AVATAR_IDS = new Set(CUSTOM_AVATARS.map((a) => a.id));

export type AvatarFrameId =
  | 'default'
  | 'bronze'
  | 'gold'
  | 'diamond'
  | 'fire'
  | 'turquoise'
  | 'emerald'
  | 'royal';

export interface AvatarFrameDef {
  id: AvatarFrameId;
  label: Record<Lang, string>;
  minWins: number;
  shopItemId?: string;
  borderClass: string;
  glowColor: string;
}

export const AVATAR_FRAMES: AvatarFrameDef[] = [
  { id: 'default', label: { uz: 'Standart', en: 'Default' }, minWins: 0, borderClass: 'ring-white/40', glowColor: '' },
  { id: 'bronze', label: { uz: 'Bronza', en: 'Bronze' }, minWins: 1, borderClass: 'ring-amber-600', glowColor: 'rgba(217,119,6,0.55)' },
  { id: 'gold', label: { uz: 'Oltin', en: 'Gold' }, minWins: 3, borderClass: 'ring-yellow-300', glowColor: 'rgba(253,224,71,0.75)' },
  { id: 'diamond', label: { uz: 'Olmos', en: 'Diamond' }, minWins: 6, borderClass: 'ring-cyan-300', glowColor: 'rgba(34,211,238,0.85)' },
  { id: 'fire', label: { uz: 'Olovli', en: 'Blaze' }, minWins: 10, shopItemId: 'frame_blaze', borderClass: 'ring-orange-400', glowColor: 'rgba(249,115,22,0.9)' },
  { id: 'turquoise', label: { uz: 'Feruza', en: 'Turquoise' }, minWins: 999, shopItemId: 'frame_turquoise', borderClass: 'ring-teal-300', glowColor: 'rgba(45,212,191,0.95)' },
  { id: 'emerald', label: { uz: 'Zumrad', en: 'Emerald' }, minWins: 999, shopItemId: 'frame_emerald', borderClass: 'ring-emerald-300', glowColor: 'rgba(52,211,153,0.9)' },
  { id: 'royal', label: { uz: 'Shohona', en: 'Royal' }, minWins: 999, shopItemId: 'frame_royal', borderClass: 'ring-amber-300', glowColor: 'rgba(192,132,252,0.95)' },
];

export const VALID_FRAME_IDS = new Set<string>(AVATAR_FRAMES.map((f) => f.id));

export function getFrameDef(id?: string | null): AvatarFrameDef {
  return AVATAR_FRAMES.find((f) => f.id === id) || AVATAR_FRAMES[0];
}

export function getLevelInfo(xp = 0, lang: Lang = 'uz') {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 250) + 1;
  const intoLevel = safeXp % 250;
  const progressPct = Math.min(100, Math.round((intoLevel / 250) * 100));
  const rankUz =
    level >= 18 ? 'Imperator' :
    level >= 13 ? 'Sarkarda' :
    level >= 9 ? 'General' :
    level >= 6 ? 'Kapitan' :
    level >= 3 ? 'Leytenant' : 'Askar';
  const rankEn =
    level >= 18 ? 'Emperor' :
    level >= 13 ? 'Warlord' :
    level >= 9 ? 'General' :
    level >= 6 ? 'Captain' :
    level >= 3 ? 'Lieutenant' : 'Soldier';
  return { level, intoLevel, nextXp: 250, progressPct, rank: lang === 'uz' ? rankUz : rankEn };
}

export function getAvatarDef(id?: string | null): AvatarDef {
  return CUSTOM_AVATARS.find((a) => a.id === id) || CUSTOM_AVATARS[0];
}

export function sanitizeAvatarPhoto(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  if (raw.length > 24_000) return '';
  // Allow only raster base64 images (blocks SVG/XSS) or strict https URLs
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return raw;
  }
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' && raw.length <= 512) return u.toString();
  } catch {
    // invalid url
  }
  return '';
}

export function compressPhotoFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Invalid image file'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Decode failed'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        let url = canvas.toDataURL('image/jpeg', 0.78);
        if (url.length > 22_000) {
          url = canvas.toDataURL('image/jpeg', 0.52);
        }
        if (url.length > 24_000) {
          reject(new Error('Image too large'));
          return;
        }
        resolve(url);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
