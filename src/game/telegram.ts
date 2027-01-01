import { Lang } from './types';

export interface TelegramUser {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
  photoUrl?: string;
}

export interface TelegramStatus {
  configured: boolean;
  botUsername: string | null;
  mode: 'polling' | 'webhook' | 'unconfigured';
  players: number;
}

export interface TelegramLaunchContext {
  inTelegram: boolean;
  initData: string;
  user: TelegramUser | null;
  startRoomCode: string;
  startMode: 'classic' | 'medieval' | 'sandbox' | null;
}

interface TgWebAppLike {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id?: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
      photo_url?: string;
    };
    start_param?: string;
  };
  ready?: () => void;
  expand?: () => void;
  disableVerticalSwipes?: () => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  };
}

function getTg(): TgWebAppLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { Telegram?: { WebApp?: TgWebAppLike } };
  const wa = w.Telegram?.WebApp;
  if (!wa) return null;
  return wa;
}

function sanitizeHttpsUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeRoomCode(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function parseStartParam(raw?: string | null): {
  roomCode: string;
  mode: 'classic' | 'medieval' | 'sandbox' | null;
} {
  if (!raw || typeof raw !== 'string') return { roomCode: '', mode: null };
  const clean = raw.trim();
  if (/^room_[A-Za-z0-9]{1,6}$/i.test(clean)) {
    return { roomCode: sanitizeRoomCode(clean.slice(5)), mode: null };
  }
  if (/^mode_medieval$/i.test(clean)) return { roomCode: '', mode: 'medieval' };
  if (/^mode_sandbox$/i.test(clean)) return { roomCode: '', mode: 'sandbox' };
  if (/^mode_classic$/i.test(clean)) return { roomCode: '', mode: 'classic' };
  return { roomCode: '', mode: null };
}

export function initTelegramWebApp(): TelegramLaunchContext {
  const tg = getTg();
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const urlRoom = sanitizeRoomCode(params?.get('room'));
  const urlModeRaw = params?.get('mode');
  const urlMode =
    urlModeRaw === 'medieval' || urlModeRaw === 'sandbox' || urlModeRaw === 'classic'
      ? urlModeRaw
      : null;

  const startParamRaw = tg?.initDataUnsafe?.start_param || params?.get('tgWebAppStartParam') || params?.get('startapp');
  const parsed = parseStartParam(startParamRaw);

  const hasInitData = Boolean(tg?.initData && tg.initData.length > 0);
  const rawUser = tg?.initDataUnsafe?.user;
  const inTelegram = Boolean(hasInitData || (tg && rawUser?.id));

  if (inTelegram && tg) {
    try {
      tg.ready?.();
      tg.expand?.();
      tg.disableVerticalSwipes?.();
      tg.setHeaderColor?.('#0b1757');
      tg.setBackgroundColor?.('#0b1757');
    } catch {
      // ignore older client bridge quirks
    }
  }

  const user: TelegramUser | null =
    rawUser && typeof rawUser.id === 'number' && typeof rawUser.first_name === 'string'
      ? {
          id: rawUser.id,
          firstName: rawUser.first_name.trim().slice(0, 32),
          lastName: rawUser.last_name?.trim().slice(0, 32),
          username: rawUser.username?.trim().slice(0, 32),
          languageCode: rawUser.language_code?.trim().slice(0, 8),
          photoUrl: sanitizeHttpsUrl(rawUser.photo_url),
        }
      : null;

  return {
    inTelegram,
    initData: hasInitData ? (tg?.initData || '') : '',
    user,
    startRoomCode: parsed.roomCode || urlRoom,
    startMode: parsed.mode || urlMode,
  };
}

export function setTelegramClosingConfirm(enabled: boolean) {
  const tg = getTg();
  if (!tg) return;
  try {
    if (enabled) tg.enableClosingConfirmation?.();
    else tg.disableClosingConfirmation?.();
  } catch {
    // ignore unsupported clients
  }
}

export function telegramHaptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning') {
  const tg = getTg();
  if (!tg?.HapticFeedback) return;
  try {
    if (kind === 'success' || kind === 'error' || kind === 'warning') {
      tg.HapticFeedback.notificationOccurred?.(kind);
    } else {
      tg.HapticFeedback.impactOccurred?.(kind);
    }
  } catch {
    // ignore
  }
}

export function buildSafeBotUrl(botUsername: string | null | undefined, startParam?: string): string | null {
  if (!botUsername || !/^[A-Za-z0-9_]{5,32}$/.test(botUsername)) return null;
  const base = `https://t.me/${botUsername}`;
  if (!startParam || !/^[A-Za-z0-9_-]{1,64}$/.test(startParam)) return base;
  return `${base}?start=${encodeURIComponent(startParam)}`;
}

export function shareRoomInTelegram(roomCode: string, botUsername: string | null, lang: Lang): boolean {
  const tg = getTg();
  const code = sanitizeRoomCode(roomCode);
  if (!code) return false;
  const inviteUrl =
    buildSafeBotUrl(botUsername, `room_${code}`) ||
    `${window.location.origin}${window.location.pathname}?room=${code}`;
  const text =
    lang === 'uz'
      ? `Worldball Conquest o'yiniga qo'shiling! Xona kodi: ${code}`
      : `Join my Worldball Conquest match! Room code: ${code}`;
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`;

  if (tg?.openTelegramLink) {
    try {
      tg.openTelegramLink(shareUrl);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function shareMatchResultInTelegram(params: {
  won: boolean;
  countryName: string;
  rank: number;
  peakPct: number;
  botUsername: string | null;
  lang: Lang;
}): boolean {
  const tg = getTg();
  const inviteUrl =
    buildSafeBotUrl(params.botUsername) ||
    `${window.location.origin}${window.location.pathname}`;
  const text =
    params.lang === 'uz'
      ? params.won
        ? `🏆 Worldball Conquest'da ${params.countryName} bilan G'ALABA qozondim! (#${params.rank}, eng ko'p hudud: ${params.peakPct.toFixed(1)}%) — sinab ko'ring!`
        : `⚔️ Worldball Conquest'da ${params.countryName} bilan #${params.rank}-o'rinni oldim (${params.peakPct.toFixed(1)}%)! Kuch sinashing!`
      : params.won
        ? `🏆 I won Worldball Conquest as ${params.countryName}! (#${params.rank}, peak: ${params.peakPct.toFixed(1)}%) — challenge me!`
        : `⚔️ I placed #${params.rank} as ${params.countryName} in Worldball Conquest (${params.peakPct.toFixed(1)}%)!`;
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`;

  if (tg?.openTelegramLink) {
    try {
      tg.openTelegramLink(shareUrl);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function fetchTelegramStatus(): Promise<TelegramStatus> {
  try {
    const res = await fetch('/api/telegram/status');
    if (!res.ok) return { configured: false, botUsername: null, mode: 'unconfigured', players: 0 };
    const data = (await res.json()) as Partial<TelegramStatus>;
    return {
      configured: Boolean(data.configured),
      botUsername:
        typeof data.botUsername === 'string' && /^[A-Za-z0-9_]{5,32}$/.test(data.botUsername)
          ? data.botUsername
          : null,
      mode: data.mode === 'polling' || data.mode === 'webhook' ? data.mode : 'unconfigured',
      players: typeof data.players === 'number' ? data.players : 0,
    };
  } catch {
    return { configured: false, botUsername: null, mode: 'unconfigured', players: 0 };
  }
}

export async function verifyTelegramAuth(initData: string): Promise<TelegramUser | null> {
  if (!initData) return null;
  try {
    const res = await fetch('/api/telegram/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; user?: TelegramUser };
    return data.ok && data.user ? data.user : null;
  } catch {
    return null;
  }
}

export async function submitTelegramScore(params: {
  initData: string;
  won: boolean;
  worldPct: number;
  conquered: number;
  avatarId?: string;
  avatarFrame?: string;
  level?: number;
}) {
  if (!params.initData) return;
  try {
    await fetch('/api/telegram/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // non-blocking
  }
}

export const REQUIRED_CHANNEL_HANDLE = '@FuizStudioGames';
export const REQUIRED_CHANNEL_URL = 'https://t.me/FuizStudioGames';

export interface SubscriptionCheckResult {
  ok: boolean;
  subscribed: boolean;
  verified: boolean;
  reason?: string;
}

export function openRequiredChannel(): boolean {
  const tg = getTg();
  if (tg?.openTelegramLink) {
    try {
      tg.openTelegramLink(REQUIRED_CHANNEL_URL);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function checkChannelSubscription(initData: string): Promise<SubscriptionCheckResult> {
  if (!initData) {
    return { ok: false, subscribed: false, verified: false, reason: 'no_telegram_auth' };
  }
  try {
    const res = await fetch('/api/telegram/check-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }),
    });
    if (!res.ok) {
      return { ok: false, subscribed: false, verified: false, reason: `http_${res.status}` };
    }
    const data = (await res.json()) as Partial<SubscriptionCheckResult>;
    return {
      ok: Boolean(data.ok),
      subscribed: Boolean(data.subscribed),
      verified: Boolean(data.verified),
      reason: typeof data.reason === 'string' ? data.reason : undefined,
    };
  } catch {
    return { ok: false, subscribed: false, verified: false, reason: 'network_error' };
  }
}

