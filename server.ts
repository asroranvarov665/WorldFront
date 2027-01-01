import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Telegram Bot server-side configuration (never exposed to browser)
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
let telegramBotUsername: string | null = (process.env.TELEGRAM_BOT_USERNAME || '')
  .replace(/^@/, '')
  .trim() || null;
let telegramMode: 'polling' | 'webhook' | 'unconfigured' = 'unconfigured';

function getSafeAppUrl(): string | null {
  const raw = (process.env.APP_URL || '').trim();
  if (!raw || raw === 'MY_APP_URL') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

interface VerifiedTelegramUser {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
  photoUrl?: string;
}

interface TelegramLeaderboardEntry {
  userId: number;
  name: string;
  username?: string;
  avatarId?: string;
  avatarFrame?: string;
  level?: number;
  wins: number;
  matches: number;
  bestWorldPct: number;
  totalConquered: number;
  updatedAt: number;
}

const tgLeaderboard = new Map<number, TelegramLeaderboardEntry>();
const TELEGRAM_GROUP_CHAT_ID = (process.env.TELEGRAM_GROUP_CHAT_ID || '').trim();
const ADMIN_PASSCODE_ENV = (process.env.ADMIN_PASSCODE || '').trim();
let claimedAdminHash: { salt: string; hashHex: string } | null = null;
const adminSessions = new Map<string, number>();
let globalSpeedLock = false;

function hashPasscode(pass: string, saltHex?: string): { salt: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(pass, salt, 32).toString('hex');
  return { salt, hashHex };
}

function verifyAdminPasscode(pass: string): boolean {
  if (!pass || typeof pass !== 'string' || pass.length > 128) return false;
  if (ADMIN_PASSCODE_ENV) {
    return safeEqualText(pass, ADMIN_PASSCODE_ENV);
  }
  if (claimedAdminHash) {
    const candidate = hashPasscode(pass, claimedAdminHash.salt);
    return safeEqualText(candidate.hashHex, claimedAdminHash.hashHex);
  }
  return false;
}

function requireAdminToken(req: express.Request, res: express.Response): boolean {
  const auth = req.get('authorization') || '';
  const match = /^Bearer\s+([a-fA-F0-9]{64})$/.exec(auth);
  if (!match) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return false;
  }
  const expiresAt = adminSessions.get(match[1]);
  if (!expiresAt || expiresAt < Date.now()) {
    adminSessions.delete(match[1]);
    res.status(401).json({ ok: false, error: 'Session expired' });
    return false;
  }
  return true;
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeHttpsPhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

function verifyTelegramInitData(initData: unknown): VerifiedTelegramUser | null {
  if (!TELEGRAM_BOT_TOKEN || typeof initData !== 'string' || initData.length === 0 || initData.length > 4096) {
    return null;
  }
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash') || '';
    if (!/^[a-fA-F0-9]{64}$/.test(hash)) return null;

    const pairs: string[] = [];
    params.forEach((value, key) => {
      if (key !== 'hash') pairs.push(`${key}=${value}`);
    });
    pairs.sort();
    const dataCheckString = pairs.join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(TELEGRAM_BOT_TOKEN).digest();
    const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest();
    const providedHash = Buffer.from(hash, 'hex');
    if (expectedHash.length !== providedHash.length || !crypto.timingSafeEqual(expectedHash, providedHash)) {
      return null;
    }

    const authDate = Number(params.get('auth_date'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > 86400 || authDate > nowSec + 300) {
      return null;
    }

    const rawUser = params.get('user');
    if (!rawUser) return null;
    const parsedUser = JSON.parse(rawUser) as Record<string, unknown>;
    const id = Number(parsedUser.id);
    if (!Number.isInteger(id) || id <= 0) return null;

    return {
      id,
      firstName: cleanText(parsedUser.first_name, 32, 'Player'),
      lastName: typeof parsedUser.last_name === 'string' ? cleanText(parsedUser.last_name, 32, '') || undefined : undefined,
      username: typeof parsedUser.username === 'string' ? cleanText(parsedUser.username, 32, '') || undefined : undefined,
      languageCode: typeof parsedUser.language_code === 'string' ? cleanText(parsedUser.language_code, 8, '') || undefined : undefined,
      photoUrl: sanitizeHttpsPhotoUrl(parsedUser.photo_url),
    };
  } catch {
    return null;
  }
}

async function tgApiCall(method: string, payload?: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  if (!TELEGRAM_BOT_TOKEN || !/^[A-Za-z0-9_]+$/.test(method)) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
      method: payload ? 'POST' : 'GET',
      headers: payload ? { 'Content-Type': 'application/json' } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || !data.ok) {
      const desc = typeof data.description === 'string' ? data.description : `HTTP ${res.status}`;
      console.error(`Telegram API ${method} failed:`, desc);
      return null;
    }
    return data;
  } catch {
    console.error(`Telegram API ${method} network error`);
    return null;
  }
}

function buildLeaderboardText(isUz: boolean): string {
  const entries = Array.from(tgLeaderboard.values())
    .sort((a, b) => b.wins - a.wins || b.bestWorldPct - a.bestWorldPct)
    .slice(0, 10);
  if (entries.length === 0) {
    return isUz
      ? "🏆 Telegram reytingi hozircha bo'sh.\nBirinchi bo'lib o'yinni yutib, ro'yxatga kiring!"
      : '🏆 Telegram leaderboard is empty yet.\nPlay a match and claim the #1 spot!';
  }
  const medals = ['🥇', '🥈', '🥉'];
  const header = isUz ? '🏆 Eng kuchli qo‘mondonlar:\n\n' : '🏆 Top Commanders:\n\n';
  const lines = entries.map((e, idx) => {
    const prefix = medals[idx] || `${idx + 1}.`;
    return `${prefix} ${e.name} — ${e.wins} ${isUz ? "g'alaba" : 'wins'} · ${e.bestWorldPct.toFixed(1)}%`;
  });
  return header + lines.join('\n');
}

function buildLaunchUrl(query?: Record<string, string>): string | null {
  const base = getSafeAppUrl();
  if (!base) return null;
  if (!query || Object.keys(query).length === 0) return base;
  const u = new URL(base);
  for (const [k, v] of Object.entries(query)) {
    u.searchParams.set(k, v);
  }
  return u.toString();
}

function buildMainKeyboard(isUz: boolean, roomCode?: string) {
  const playUrl = buildLaunchUrl(roomCode ? { room: roomCode } : undefined);
  const medievalUrl = buildLaunchUrl({ mode: 'medieval' });
  const sandboxUrl = buildLaunchUrl({ mode: 'sandbox' });
  const rows: Array<Array<Record<string, unknown>>> = [];

  if (playUrl) {
    rows.push([
      {
        text: roomCode
          ? (isUz ? `🎮 Xonaga kirish (${roomCode})` : `🎮 Join Room (${roomCode})`)
          : (isUz ? "🎮 O'ynash (Worldball)" : '🎮 Play Worldball'),
        web_app: { url: playUrl },
      },
    ]);
  }
  if (medievalUrl && sandboxUrl) {
    rows.push([
      { text: isUz ? "⚔️ O'rta asr" : '⚔️ Medieval', web_app: { url: medievalUrl } },
      { text: isUz ? '🎨 Sandbox' : '🎨 Sandbox', web_app: { url: sandboxUrl } },
    ]);
  }
  rows.push([
    { text: isUz ? '👥 Onlayn xona' : '👥 Online Room', callback_data: 'new_room' },
    { text: isUz ? '🏆 Reyting' : '🏆 Top', callback_data: 'top' },
    { text: isUz ? 'ℹ️ Yordam' : 'ℹ️ Help', callback_data: 'help' },
  ]);
  return { inline_keyboard: rows };
}

function createQuickRoomFromBot(creatorName: string): Room {
  const now = Date.now();
  const code = generateRoomCode();
  const hostId = crypto.randomUUID();
  const room: Room = {
    code,
    hostId,
    status: 'lobby',
    mapId: 'world',
    difficulty: 'normal',
    gameMode: 'classic',
    scenario: 'modern',
    seed: Math.floor(Math.random() * 1_000_000_000),
    seq: 0,
    createdAt: now,
    speedLocked: false,
    players: new Map(),
    cleanupTimer: setTimeout(() => {
      const current = rooms.get(code);
      if (current && current.players.size === 0) {
        rooms.delete(code);
        roomSockets.delete(code);
      }
    }, 10 * 60_000),
  };
  rooms.set(code, room);
  void creatorName;
  return room;
}

async function handleTelegramUpdate(update: Record<string, unknown>) {
  const callback = update.callback_query as Record<string, unknown> | undefined;
  if (callback) {
    const callbackId = typeof callback.id === 'string' ? callback.id : '';
    const data = typeof callback.data === 'string' ? callback.data : '';
    const from = (callback.from || {}) as Record<string, unknown>;
    const msg = (callback.message || {}) as Record<string, unknown>;
    const chat = (msg.chat || {}) as Record<string, unknown>;
    const chatId = Number(chat.id);
    const isUz = String(from.language_code || 'uz').toLowerCase().startsWith('uz');

    if (callbackId) {
      void tgApiCall('answerCallbackQuery', { callback_query_id: callbackId });
    }
    if (!Number.isFinite(chatId)) return;

    if (data === 'top') {
      await tgApiCall('sendMessage', {
        chat_id: chatId,
        text: buildLeaderboardText(isUz),
        reply_markup: buildMainKeyboard(isUz),
      });
    } else if (data === 'help') {
      const helpText = isUz
        ? "🗺 Worldball Conquest — tezkor qo'llanma:\n\n• 3 rejim: Klassik, O'rta asr (otliqlar, manjaniq, galiyon), Sandbox (o'z davlatingizni yasang)\n• Xaritani bosing — hujum qiling, o'z binongizni bosing — Lv 1–3 ga ko'taring\n• Buyruqlar: /play, /room, /top, /help"
        : '🗺 Worldball Conquest — Quick Guide:\n\n• 3 modes: Classic, Medieval (cavalry, catapult, galleon), Sandbox (build your own nation)\n• Tap rivals to attack, tap your own buildings to upgrade Lv 1–3\n• Commands: /play, /room, /top, /help';
      await tgApiCall('sendMessage', {
        chat_id: chatId,
        text: helpText,
        reply_markup: buildMainKeyboard(isUz),
      });
    } else if (data === 'new_room') {
      const room = createQuickRoomFromBot(cleanText(from.first_name, 18, 'Commander'));
      const shareText = isUz
        ? `👥 Do'stlar bilan o'ynash uchun xona yaratildi!\n\nXona kodi: ${room.code}\nDo'stlaringizga shu kodni yuboring yoki quyidagi tugmani bosing:`
        : `👥 Multiplayer room created!\n\nRoom code: ${room.code}\nShare this code with friends or tap below to enter:`;
      const deepLink =
        telegramBotUsername && /^[A-Za-z0-9_]{5,32}$/.test(telegramBotUsername)
          ? `\nhttps://t.me/${telegramBotUsername}?start=room_${room.code}`
          : '';
      await tgApiCall('sendMessage', {
        chat_id: chatId,
        text: shareText + deepLink,
        reply_markup: buildMainKeyboard(isUz, room.code),
      });
    }
    return;
  }

  const message = update.message as Record<string, unknown> | undefined;
  if (!message) return;
  const chat = (message.chat || {}) as Record<string, unknown>;
  const from = (message.from || {}) as Record<string, unknown>;
  const chatId = Number(chat.id);
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!Number.isFinite(chatId) || !text) return;

  const isUz = !String(from.language_code || '').toLowerCase().startsWith('en');
  const firstName = cleanText(from.first_name, 24, isUz ? "Qo'mondon" : 'Commander');
  const [rawCmd = '', rawArg = ''] = text.split(/\s+/, 2);
  const cmd = rawCmd.toLowerCase().split('@')[0];

  if (cmd === '/start') {
    const roomMatch = /^room_([A-Za-z0-9]{1,6})$/i.exec(rawArg);
    const roomCode = roomMatch ? cleanCode(roomMatch[1]) : undefined;
    const welcome = roomCode
      ? (isUz
          ? `Salom, ${firstName}! 👋\nSizni ${roomCode} raqamli onlayn jangga taklif qilishdi. Boshlash uchun tugmani bosing!`
          : `Hi, ${firstName}! 👋\nYou were invited to online room ${roomCode}. Tap below to jump in!`)
      : (isUz
          ? `Salom, ${firstName}! 🌍\nWorldball Conquest Telegram o'yiniga xush kelibsiz!\n\nImperiya quring, qo'shin boshqaring va butun dunyoni zabt eting. Boshlash uchun quyidagi tugmani bosing:`
          : `Hi, ${firstName}! 🌍\nWelcome to Worldball Conquest on Telegram!\n\nBuild your empire, command armies, and conquer the world. Tap below to launch:`);
    await tgApiCall('sendMessage', {
      chat_id: chatId,
      text: welcome,
      reply_markup: buildMainKeyboard(isUz, roomCode),
    });
    return;
  }

  if (cmd === '/play') {
    const msgText = isUz ? "🎮 O'yinni ochish uchun tugmani bosing:" : '🎮 Tap below to launch the game:';
    await tgApiCall('sendMessage', {
      chat_id: chatId,
      text: msgText,
      reply_markup: buildMainKeyboard(isUz),
    });
    return;
  }

  if (cmd === '/room') {
    const room = createQuickRoomFromBot(firstName);
    const deepLink =
      telegramBotUsername && /^[A-Za-z0-9_]{5,32}$/.test(telegramBotUsername)
        ? `\nhttps://t.me/${telegramBotUsername}?start=room_${room.code}`
        : '';
    const msgText = isUz
      ? `👥 Yangi onlayn xona tayyor!\nKod: ${room.code}${deepLink}`
      : `👥 New online room ready!\nCode: ${room.code}${deepLink}`;
    await tgApiCall('sendMessage', {
      chat_id: chatId,
      text: msgText,
      reply_markup: buildMainKeyboard(isUz, room.code),
    });
    return;
  }

  if (cmd === '/top') {
    await tgApiCall('sendMessage', {
      chat_id: chatId,
      text: buildLeaderboardText(isUz),
      reply_markup: buildMainKeyboard(isUz),
    });
    return;
  }

  if (cmd === '/help') {
    const helpText = isUz
      ? "ℹ️ Buyruqlar:\n/start — Bosh menyu\n/play — O'yinni boshlash\n/room — Do'stlar bilan xona ochish\n/top — Reyting\n/help — Yordam"
      : 'ℹ️ Commands:\n/start — Main menu\n/play — Launch game\n/room — Create multiplayer room\n/top — Leaderboard\n/help — Help';
    await tgApiCall('sendMessage', {
      chat_id: chatId,
      text: helpText,
      reply_markup: buildMainKeyboard(isUz),
    });
  }
}

let pollingStopped = false;
async function startTelegramPolling() {
  let offset = 0;
  pollingStopped = false;
  while (!pollingStopped && TELEGRAM_BOT_TOKEN) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?timeout=25&offset=${offset}&allowed_updates=${encodeURIComponent(JSON.stringify(['message', 'callback_query']))}`
      );
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, res.status === 409 ? 6000 : 4000));
        continue;
      }
      const data = (await res.json()) as { ok?: boolean; result?: Array<Record<string, unknown>> };
      if (!data.ok || !Array.isArray(data.result)) {
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      for (const upd of data.result) {
        const updId = Number(upd.update_id);
        if (Number.isFinite(updId) && updId >= offset) offset = updId + 1;
        await handleTelegramUpdate(upd);
      }
    } catch {
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

async function initTelegramBot() {
  if (!TELEGRAM_BOT_TOKEN) {
    telegramMode = 'unconfigured';
    return;
  }

  const me = await tgApiCall('getMe');
  const result = me?.result as Record<string, unknown> | undefined;
  if (result && typeof result.username === 'string' && /^[A-Za-z0-9_]{5,32}$/.test(result.username)) {
    telegramBotUsername = result.username;
  }

  // Register bot command list & persistent Menu button to launch the Mini App
  await tgApiCall('setMyCommands', {
    commands: [
      { command: 'play', description: "O'yinni boshlash / Play" },
      { command: 'room', description: 'Onlayn xona yaratish / Create room' },
      { command: 'top', description: 'Reyting / Leaderboard' },
      { command: 'help', description: 'Yordam / Help' },
    ],
  });

  const appUrl = getSafeAppUrl();
  if (appUrl) {
    await tgApiCall('setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: "O'ynash",
        web_app: { url: appUrl },
      },
    });
  }

  const canUseWebhook = Boolean(
    TELEGRAM_WEBHOOK_SECRET &&
    appUrl &&
    !appUrl.includes('ais-dev-')
  );

  if (canUseWebhook && appUrl) {
    const ok = await tgApiCall('setWebhook', {
      url: `${appUrl}/api/telegram/webhook`,
      secret_token: TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ['message', 'callback_query'],
    });
    if (ok) {
      telegramMode = 'webhook';
      console.log(`Telegram Bot webhook active for @${telegramBotUsername || 'bot'}`);
      return;
    }
  }

  // Default: long polling works everywhere including dev/preview without extra webhook setup
  await tgApiCall('deleteWebhook', { drop_pending_updates: false });
  telegramMode = 'polling';
  console.log(`Telegram Bot polling active for @${telegramBotUsername || 'bot'}`);
  void startTelegramPolling();
}

type MapPresetId = 'world' | 'central_asia' | 'europe' | 'asia';
type Difficulty = 'easy' | 'normal' | 'hard';

const VALID_MAPS = new Set<MapPresetId>(['world', 'central_asia', 'europe', 'asia']);
const VALID_DIFFS = new Set<Difficulty>(['easy', 'normal', 'hard']);
const VALID_BUILDINGS = new Set([
  'city',
  'factory',
  'port',
  'fort',
  'sam',
  'tank',
  'jet',
  'warship',
  'submarine',
  'paratrooper',
  'spy',
  'bridge',
  'satellite',
  'missile',
  'nuke',
  'shield',
]);

const VALID_AVATAR_IDS = new Set([
  'emperor', 'sultan', 'knight', 'commander', 'admiral',
  'pilot', 'pharaoh', 'viking', 'samurai', 'spy',
  'astronaut', 'scholar', 'falcon', 'lion', 'wolf',
  'dragon', 'tiger', 'wizard', 'gladiator', 'captain',
]);

function cleanAvatarId(raw: unknown): string {
  return typeof raw === 'string' && VALID_AVATAR_IDS.has(raw) ? raw : 'emperor';
}

function cleanAvatarPhoto(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 24_000) return '';
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && raw.length <= 512 ? u.toString() : '';
  } catch {
    return '';
  }
}

const VALID_FRAME_IDS = new Set([
  'default',
  'bronze',
  'gold',
  'diamond',
  'fire',
  'turquoise',
  'emerald',
  'royal',
]);
const VALID_GAME_MODES = new Set(['classic', 'medieval', 'sandbox']);
const VALID_SCENARIOS = new Set(['modern', '1400', '1914', 'grand_war']);
const VALID_CHAT_BADGES = new Set(['', '💎', '⚡', '👑', '🔥', '🏆']);
function cleanAvatarFrame(raw: unknown): string {
  return typeof raw === 'string' && VALID_FRAME_IDS.has(raw) ? raw : 'default';
}
function cleanChatBadge(raw: unknown): string {
  return typeof raw === 'string' && VALID_CHAT_BADGES.has(raw) ? raw : '';
}
function cleanAudioDataUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < 32 || raw.length > 175_000) return '';
  if (/^data:audio\/(webm|ogg|mp4|mpeg|wav)(?:;codecs=[a-zA-Z0-9.,_-]+)?;base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return raw;
  }
  return '';
}

const FREE_NATION_POOL = [
  '860', '398', '792', '643', '840', '276', '250', '826', '380', '724',
  '156', '392', '410', '356', '076', '032', '818', '682', '364', '804',
  '616', '752', '795', '760', '368', '417', '762', '031', '268', '004',
  '124', '036', '484', '528', '056', '756', '040', '203', '642', '300',
  '620', '246', '578', '208', '372', '566', '710', '012', '504', '360',
  '608', '764', '704', '458', '586', '050', '170', '604', '152', '862',
];

function pickUniqueIsoForRoom(room: Room, desiredIso: string, exceptPlayerId?: string): string | null {
  const taken = new Set<string>();
  for (const p of room.players.values()) {
    if (p.id !== exceptPlayerId) taken.add(p.iso);
  }
  if (desiredIso && !taken.has(desiredIso)) return desiredIso;
  const freePool = FREE_NATION_POOL.filter((iso) => !taken.has(iso));
  if (freePool.length > 0) {
    return freePool[Math.floor(Math.random() * freePool.length)];
  }
  return null;
}

function ensureUniqueRoomIsos(room: Room) {
  const used = new Set<string>();
  for (const p of room.players.values()) {
    if (!used.has(p.iso)) {
      used.add(p.iso);
      continue;
    }
    const replacement = FREE_NATION_POOL.find((iso) => !used.has(iso));
    if (replacement) {
      p.iso = replacement;
      used.add(replacement);
    }
  }
}

interface RoomPlayer {
  id: string;
  token: string;
  name: string;
  iso: string;
  color: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  title?: string;
  chatBadge?: string;
  connected: boolean;
  joinedAt: number;
  lastSeen: number;
}

interface Room {
  code: string;
  hostId: string;
  status: 'lobby' | 'playing';
  mapId: MapPresetId;
  difficulty: Difficulty;
  gameMode: 'classic' | 'medieval' | 'sandbox';
  scenario: 'modern' | '1400' | '1914' | 'grand_war';
  seed: number;
  seq: number;
  speedLocked: boolean;
  createdAt: number;
  players: Map<string, RoomPlayer>;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

interface GlobalChatMessage {
  id: string;
  senderId: string;
  name: string;
  iso: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  title: string;
  chatBadge: string;
  kind: 'text' | 'voice';
  text?: string;
  audioDataUrl?: string;
  durationSec?: number;
  ts: number;
}

interface GlobalVoicePeer {
  peerId: string;
  name: string;
  iso: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  speaking: boolean;
}

interface SocketMeta {
  playerId: string | null;
  roomCode: string | null;
  globalPeerId: string;
  inGlobalVoice: boolean;
  msgCount: number;
  windowStart: number;
  lastGlobalPost: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();
const roomSockets = new Map<string, Set<WebSocket>>();
const globalSockets = new Set<WebSocket>();
const globalVoicePeers = new Map<string, { ws: WebSocket; peer: GlobalVoicePeer }>();
const globalChatHistory: GlobalChatMessage[] = [];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(5);
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function cleanText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLen);
  return trimmed || fallback;
}

function cleanIso(raw: unknown, fallback = '860'): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.replace(/[^0-9A-Za-z]/g, '').slice(0, 8);
  return clean || fallback;
}

function cleanColor(raw: unknown): string {
  if (typeof raw !== 'string') return '#38bdf8';
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#38bdf8';
}

function cleanCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    mapId: room.mapId,
    difficulty: room.difficulty,
    gameMode: room.gameMode,
    scenario: room.scenario,
    seed: room.seed,
    speedLocked: Boolean(room.speedLocked || globalSpeedLock),
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      iso: p.iso,
      color: p.color,
      avatarId: p.avatarId,
      avatarPhoto: p.avatarPhoto,
      avatarFrame: p.avatarFrame,
      title: p.title || '',
      chatBadge: p.chatBadge || '',
      connected: p.connected,
    })),
  };
}

function broadcastGlobal(payload: unknown, except?: WebSocket) {
  const encoded = JSON.stringify(payload);
  for (const s of globalSockets) {
    if (except && s === except) continue;
    if (s.readyState === WebSocket.OPEN) {
      s.send(encoded);
    }
  }
}

function broadcastGlobalVoicePeers() {
  const peers = Array.from(globalVoicePeers.values()).map((v) => v.peer);
  broadcastGlobal({ type: 'global:voice_peers', peers });
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoomState(room: Room, eventType: 'room:state' | 'room:started' = 'room:state') {
  const sockets = roomSockets.get(room.code);
  if (!sockets) return;
  const publicRoom = serializeRoom(room);
  for (const ws of sockets) {
    const meta = socketMeta.get(ws);
    if (!meta?.playerId) continue;
    const player = room.players.get(meta.playerId);
    sendJson(ws, {
      type: eventType,
      room: publicRoom,
      selfId: meta.playerId,
      selfToken: player?.token ?? '',
    });
  }
}

function broadcastToRoom(roomCode: string, payload: unknown, except?: WebSocket) {
  const sockets = roomSockets.get(roomCode);
  if (!sockets) return;
  const encoded = JSON.stringify(payload);
  for (const ws of sockets) {
    if (except && ws === except) continue;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(encoded);
    }
  }
}

function addSocketToRoom(roomCode: string, ws: WebSocket) {
  let set = roomSockets.get(roomCode);
  if (!set) {
    set = new Set();
    roomSockets.set(roomCode, set);
  }
  set.add(ws);
}

function removeSocketFromRoom(ws: WebSocket, hardLeave: boolean) {
  const meta = socketMeta.get(ws);
  if (!meta?.roomCode || !meta.playerId) return;

  const { roomCode, playerId } = meta;
  const sockets = roomSockets.get(roomCode);
  if (sockets) {
    sockets.delete(ws);
    if (sockets.size === 0) roomSockets.delete(roomCode);
  }

  const room = rooms.get(roomCode);
  meta.roomCode = null;
  meta.playerId = null;

  if (!room) return;
  const player = room.players.get(playerId);
  if (!player) return;

  if (hardLeave) {
    room.players.delete(playerId);
  } else {
    player.connected = false;
    player.lastSeen = Date.now();
  }

  // Reassign host if needed
  if (room.hostId === playerId) {
    const connected = Array.from(room.players.values()).find((p) => p.connected);
    const anyLeft = connected || Array.from(room.players.values())[0];
    if (anyLeft) room.hostId = anyLeft.id;
  }

  const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
  if (!anyConnected || room.players.size === 0) {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => {
      const current = rooms.get(roomCode);
      if (!current) return;
      const stillActive = Array.from(current.players.values()).some((p) => p.connected);
      if (!stillActive) {
        rooms.delete(roomCode);
        roomSockets.delete(roomCode);
      }
    }, 30_000);
  }

  broadcastRoomState(room);
}

function sanitizeAction(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const kind = obj.kind;
  if (kind === 'attack') {
    const ratio = Number(obj.ratio);
    return {
      kind: 'attack',
      targetIso: cleanIso(obj.targetIso, ''),
      ratio: Number.isFinite(ratio) ? Math.min(1, Math.max(0.05, ratio)) : 0.25,
      gx: Number.isFinite(Number(obj.gx)) ? Math.round(Number(obj.gx)) : undefined,
      gy: Number.isFinite(Number(obj.gy)) ? Math.round(Number(obj.gy)) : undefined,
    };
  }
  if (kind === 'build') {
    const type = typeof obj.type === 'string' ? obj.type : '';
    if (!VALID_BUILDINGS.has(type)) return null;
    const gx = Math.round(Number(obj.gx));
    const gy = Math.round(Number(obj.gy));
    if (!Number.isFinite(gx) || !Number.isFinite(gy) || gx < 0 || gy < 0 || gx > 700 || gy > 400) {
      return null;
    }
    return { kind: 'build', type, gx, gy };
  }
  if (kind === 'ally') {
    return {
      kind: 'ally',
      targetIso: cleanIso(obj.targetIso, ''),
    };
  }
  if (kind === 'aid') {
    const aidKind = obj.aidKind === 'gold' ? 'gold' : 'troops';
    const amount = Math.round(Number(obj.amount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 5_000_000) return null;
    return {
      kind: 'aid',
      targetIso: cleanIso(obj.targetIso, ''),
      aidKind,
      amount,
    };
  }
  if (kind === 'joint_attack') {
    return {
      kind: 'joint_attack',
      allyIso: cleanIso(obj.allyIso, ''),
      targetIso: cleanIso(obj.targetIso, ''),
    };
  }
  if (kind === 'shield') {
    return { kind: 'shield' };
  }
  if (kind === 'treaty') {
    const treatyKind =
      obj.treatyKind === 'pact' || obj.treatyKind === 'break_pact' || obj.treatyKind === 'war'
        ? obj.treatyKind
        : 'peace';
    return {
      kind: 'treaty',
      targetIso: cleanIso(obj.targetIso, ''),
      treatyKind,
    };
  }
  if (kind === 'resource_aid') {
    const resKind = obj.resKind === 'oil' || obj.resKind === 'iron' ? obj.resKind : 'gold';
    const amount = Math.round(Number(obj.amount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 5_000_000) return null;
    return {
      kind: 'resource_aid',
      targetIso: cleanIso(obj.targetIso, ''),
      resKind,
      amount,
    };
  }
  if (kind === 'chat') {
    const text = cleanText(obj.text, 120, '');
    if (!text) return null;
    return { kind: 'chat', text };
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = cleanCode(req.params.code);
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({
      code: room.code,
      status: room.status,
      mapId: room.mapId,
      playerCount: room.players.size,
    });
  });

  // Public non-secret Telegram Bot status
  app.get('/api/telegram/status', (_req, res) => {
    res.json({
      configured: Boolean(TELEGRAM_BOT_TOKEN),
      botUsername: telegramBotUsername,
      mode: telegramMode,
      players: tgLeaderboard.size,
    });
  });

  // Server-side HMAC-SHA256 verification of Telegram WebApp initData
  app.post('/api/telegram/auth', (req, res) => {
    if (!TELEGRAM_BOT_TOKEN) {
      res.status(503).json({ ok: false, error: 'Telegram bot not configured' });
      return;
    }
    const verified = verifyTelegramInitData(req.body?.initData);
    if (!verified) {
      res.status(401).json({ ok: false, error: 'Invalid Telegram initData signature' });
      return;
    }
    res.json({ ok: true, user: verified });
  });

  // Server-side Telegram channel subscription check for @FuizStudioGames
  app.post('/api/telegram/check-subscription', async (req, res) => {
    if (!TELEGRAM_BOT_TOKEN) {
      res.json({ ok: true, subscribed: false, verified: false, reason: 'bot_unconfigured' });
      return;
    }
    const verified = verifyTelegramInitData(req.body?.initData);
    if (!verified) {
      res.status(401).json({ ok: false, subscribed: false, verified: false, reason: 'invalid_init_data' });
      return;
    }
    const channelId = '@FuizStudioGames';
    const data = await tgApiCall('getChatMember', {
      chat_id: channelId,
      user_id: verified.id,
    });
    if (!data || !data.ok || typeof data.result !== 'object' || data.result === null) {
      // Bot may not be an admin in @FuizStudioGames yet; let client handle gracefully
      res.json({ ok: true, subscribed: false, verified: false, reason: 'bot_cannot_verify' });
      return;
    }
    const member = data.result as { status?: string; is_member?: boolean };
    const status = typeof member.status === 'string' ? member.status : '';
    const subscribed =
      status === 'creator' ||
      status === 'administrator' ||
      status === 'member' ||
      (status === 'restricted' && member.is_member === true);
    res.json({ ok: true, subscribed, verified: true, reason: subscribed ? undefined : 'not_member' });
  });

  // Verified score update endpoint for Telegram Mini App players
  app.post('/api/telegram/score', (req, res) => {
    const verified = verifyTelegramInitData(req.body?.initData);
    if (!verified) {
      res.status(401).json({ ok: false, error: 'Invalid Telegram signature' });
      return;
    }
    const won = Boolean(req.body?.won);
    const worldPct = Math.min(100, Math.max(0, Number(req.body?.worldPct) || 0));
    const conquered = Math.min(50000, Math.max(0, Math.round(Number(req.body?.conquered) || 0)));

    const prev = tgLeaderboard.get(verified.id);
    const level = Math.min(99, Math.max(1, Math.round(Number(req.body?.level) || prev?.level || 1)));
    const entry: TelegramLeaderboardEntry = {
      userId: verified.id,
      name: verified.firstName,
      username: verified.username,
      avatarId: cleanAvatarId(req.body?.avatarId ?? prev?.avatarId),
      avatarFrame: cleanAvatarFrame(req.body?.avatarFrame ?? prev?.avatarFrame),
      level,
      wins: (prev?.wins || 0) + (won ? 1 : 0),
      matches: (prev?.matches || 0) + 1,
      bestWorldPct: Math.max(prev?.bestWorldPct || 0, worldPct),
      totalConquered: (prev?.totalConquered || 0) + conquered,
      updatedAt: Date.now(),
    };
    tgLeaderboard.set(verified.id, entry);
    res.json({ ok: true, entry });
  });

  // Public Global Top-50 Leaderboard (T3)
  app.get('/api/telegram/leaderboard', (_req, res) => {
    const entries = Array.from(tgLeaderboard.values())
      .sort((a, b) => b.wins - a.wins || b.bestWorldPct - a.bestWorldPct)
      .slice(0, 50)
      .map((e, idx) => ({
        rank: idx + 1,
        name: e.name,
        username: e.username,
        avatarId: e.avatarId || 'emperor',
        avatarFrame: e.avatarFrame || 'default',
        level: e.level || 1,
        wins: e.wins,
        matches: e.matches,
        bestWorldPct: Number(e.bestWorldPct.toFixed(1)),
      }));
    res.json({ entries });
  });

  // Admin Panel API (server-side verified passcode or one-time first-run claim)
  app.get('/api/admin/status', (_req, res) => {
    res.json({
      configured: Boolean(ADMIN_PASSCODE_ENV || claimedAdminHash),
      canClaim: !ADMIN_PASSCODE_ENV && !claimedAdminHash,
      globalSpeedLock,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    if (ADMIN_PASSCODE_ENV || claimedAdminHash) {
      res.status(409).json({ ok: false, error: 'Admin password already configured' });
      return;
    }
    const pass = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (pass.length < 6 || pass.length > 128) {
      res.status(400).json({ ok: false, error: 'Passcode must be 6-128 chars' });
      return;
    }
    claimedAdminHash = hashPasscode(pass);
    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.set(token, Date.now() + 6 * 3600_000);
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', (req, res) => {
    const pass = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyAdminPasscode(pass)) {
      res.status(403).json({ ok: false, error: 'Invalid passcode' });
      return;
    }
    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.set(token, Date.now() + 6 * 3600_000);
    res.json({ ok: true, token });
  });

  app.get('/api/admin/rooms', (req, res) => {
    if (!requireAdminToken(req, res)) return;
    res.json({
      globalSpeedLock,
      rooms: Array.from(rooms.values()).map((r) => ({
        code: r.code,
        status: r.status,
        mapId: r.mapId,
        speedLocked: Boolean(r.speedLocked || globalSpeedLock),
        players: Array.from(r.players.values()).map((p) => ({
          id: p.id,
          name: p.name,
          iso: p.iso,
          avatarId: p.avatarId,
          avatarFrame: p.avatarFrame,
          connected: p.connected,
        })),
      })),
    });
  });

  app.post('/api/admin/speed-lock', (req, res) => {
    if (!requireAdminToken(req, res)) return;
    const locked = Boolean(req.body?.locked);
    const roomCode = cleanCode(req.body?.roomCode);
    if (roomCode && rooms.has(roomCode)) {
      const r = rooms.get(roomCode)!;
      r.speedLocked = locked;
      broadcastRoomState(r);
    } else {
      globalSpeedLock = locked;
      for (const r of rooms.values()) {
        r.speedLocked = locked;
        broadcastRoomState(r);
      }
    }
    res.json({ ok: true, globalSpeedLock });
  });

  app.post('/api/admin/kick', (req, res) => {
    if (!requireAdminToken(req, res)) return;
    const roomCode = cleanCode(req.body?.roomCode);
    const playerId = typeof req.body?.playerId === 'string' ? req.body.playerId : '';
    const room = rooms.get(roomCode);
    if (!room || !room.players.has(playerId)) {
      res.status(404).json({ ok: false, error: 'Player not found' });
      return;
    }
    const sockets = roomSockets.get(roomCode);
    if (sockets) {
      for (const ws of sockets) {
        const m = socketMeta.get(ws);
        if (m && m.playerId === playerId) {
          sendJson(ws, { type: 'room:kicked', reason: 'Admin tomonidan chiqarildi' });
          sockets.delete(ws);
          m.roomCode = null;
          m.playerId = null;
          break;
        }
      }
    }
    room.players.delete(playerId);
    if (room.hostId === playerId) {
      const nextHost = Array.from(room.players.values())[0];
      if (nextHost) room.hostId = nextHost.id;
    }
    broadcastRoomState(room);
    res.json({ ok: true });
  });

  app.post('/api/admin/close-room', (req, res) => {
    if (!requireAdminToken(req, res)) return;
    const roomCode = cleanCode(req.body?.roomCode);
    const room = rooms.get(roomCode);
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found' });
      return;
    }
    const sockets = roomSockets.get(roomCode);
    if (sockets) {
      for (const ws of sockets) {
        sendJson(ws, { type: 'room:kicked', reason: 'Xona admin tomonidan yopildi' });
        const m = socketMeta.get(ws);
        if (m) {
          m.roomCode = null;
          m.playerId = null;
        }
      }
      roomSockets.delete(roomCode);
    }
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    rooms.delete(roomCode);
    res.json({ ok: true });
  });

  // Verified Telegram webhook endpoint (requires configured secret token)
  app.post('/api/telegram/webhook', (req, res) => {
    if (!TELEGRAM_WEBHOOK_SECRET) {
      res.status(403).json({ ok: false, error: 'Webhook secret not configured' });
      return;
    }
    const headerSecret = req.get('x-telegram-bot-api-secret-token') || '';
    if (!safeEqualText(headerSecret, TELEGRAM_WEBHOOK_SECRET)) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }
    res.json({ ok: true });
    if (req.body && typeof req.body === 'object') {
      void handleTelegramUpdate(req.body as Record<string, unknown>);
    }
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 220 * 1024,
  });

  wss.on('connection', (ws) => {
    const globalPeerId = crypto.randomUUID();
    socketMeta.set(ws, {
      playerId: null,
      roomCode: null,
      globalPeerId,
      inGlobalVoice: false,
      msgCount: 0,
      windowStart: Date.now(),
      lastGlobalPost: 0,
    });
    globalSockets.add(ws);
    sendJson(ws, {
      type: 'global:init',
      selfGlobalId: globalPeerId,
      messages: globalChatHistory.slice(-50),
      peers: Array.from(globalVoicePeers.values()).map((v) => v.peer),
    });

    ws.on('message', (data) => {
      const meta = socketMeta.get(ws);
      if (!meta) return;

      const now = Date.now();
      if (now - meta.windowStart > 1000) {
        meta.windowStart = now;
        meta.msgCount = 0;
      }
      meta.msgCount += 1;
      if (meta.msgCount > 45) return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      const type = msg.type;

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: Number(msg.ts) || now });
        return;
      }

      // ── Global Chat (Text & Voice Messages) ──
      if (type === 'global:chat' || type === 'global:voice') {
        if (now - meta.lastGlobalPost < 900) return;
        meta.lastGlobalPost = now;
        const base = {
          id: crypto.randomUUID(),
          senderId: meta.globalPeerId,
          name: cleanText(msg.name, 18, 'Commander'),
          iso: cleanIso(msg.iso, '860'),
          avatarId: cleanAvatarId(msg.avatarId),
          avatarPhoto: cleanAvatarPhoto(msg.avatarPhoto),
          avatarFrame: cleanAvatarFrame(msg.avatarFrame),
          title: cleanText(msg.title, 22, ''),
          chatBadge: cleanChatBadge(msg.chatBadge),
          ts: now,
        };
        let entry: GlobalChatMessage | null = null;
        if (type === 'global:chat') {
          const text = cleanText(msg.text, 220, '');
          if (!text) return;
          entry = { ...base, kind: 'text', text };
        } else {
          const audioDataUrl = cleanAudioDataUrl(msg.audioDataUrl);
          if (!audioDataUrl) {
            sendJson(ws, { type: 'room:error', message: 'Ovozli xabar noto‘g‘ri yoki juda katta' });
            return;
          }
          const durationSec = Math.min(15, Math.max(1, Math.round(Number(msg.durationSec) || 1)));
          entry = { ...base, kind: 'voice', audioDataUrl, durationSec };
        }
        globalChatHistory.push(entry);
        if (globalChatHistory.length > 60) {
          globalChatHistory.splice(0, globalChatHistory.length - 60);
        }
        broadcastGlobal({ type: 'global:message', message: entry });
        return;
      }

      // ── Global Live Voice Channel ──
      if (type === 'global:join_voice') {
        meta.inGlobalVoice = true;
        globalVoicePeers.set(meta.globalPeerId, {
          ws,
          peer: {
            peerId: meta.globalPeerId,
            name: cleanText(msg.name, 18, 'Commander'),
            iso: cleanIso(msg.iso, '860'),
            avatarId: cleanAvatarId(msg.avatarId),
            avatarPhoto: cleanAvatarPhoto(msg.avatarPhoto),
            avatarFrame: cleanAvatarFrame(msg.avatarFrame),
            speaking: false,
          },
        });
        broadcastGlobalVoicePeers();
        return;
      }

      if (type === 'global:leave_voice') {
        meta.inGlobalVoice = false;
        if (globalVoicePeers.delete(meta.globalPeerId)) {
          broadcastGlobalVoicePeers();
        }
        return;
      }

      if (type === 'global:speaking') {
        const entry = globalVoicePeers.get(meta.globalPeerId);
        if (entry) {
          entry.peer.speaking = Boolean(msg.speaking);
          broadcastGlobalVoicePeers();
        }
        return;
      }

      if (type === 'global:rtc:offer' || type === 'global:rtc:answer' || type === 'global:rtc:ice') {
        if (!meta.inGlobalVoice) return;
        const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : '';
        const target = globalVoicePeers.get(targetId);
        if (!target || targetId === meta.globalPeerId) return;
        sendJson(target.ws, {
          type,
          fromPlayerId: meta.globalPeerId,
          sdp: type === 'global:rtc:ice' ? undefined : msg.sdp,
          candidate: type === 'global:rtc:ice' ? msg.candidate : undefined,
        });
        return;
      }

      if (type === 'room:create') {
        removeSocketFromRoom(ws, true);
        const code = generateRoomCode();
        const playerId = crypto.randomUUID();
        const token = crypto.randomBytes(12).toString('hex');
        const mapId: MapPresetId = VALID_MAPS.has(msg.mapId as MapPresetId)
          ? (msg.mapId as MapPresetId)
          : 'world';
        const difficulty: Difficulty = VALID_DIFFS.has(msg.difficulty as Difficulty)
          ? (msg.difficulty as Difficulty)
          : 'normal';

        const gameMode: 'classic' | 'medieval' | 'sandbox' = VALID_GAME_MODES.has(String(msg.gameMode))
          ? (String(msg.gameMode) as 'classic' | 'medieval' | 'sandbox')
          : 'classic';
        const scenario: 'modern' | '1400' | '1914' | 'grand_war' = VALID_SCENARIOS.has(String(msg.scenario))
          ? (String(msg.scenario) as 'modern' | '1400' | '1914' | 'grand_war')
          : gameMode === 'medieval'
            ? '1400'
            : 'modern';

        const player: RoomPlayer = {
          id: playerId,
          token,
          name: cleanText(msg.name, 18, 'Commander'),
          iso: cleanIso(msg.iso, '860'),
          color: cleanColor(msg.color),
          avatarId: cleanAvatarId(msg.avatarId),
          avatarPhoto: cleanAvatarPhoto(msg.avatarPhoto),
          avatarFrame: cleanAvatarFrame(msg.avatarFrame),
          title: cleanText(msg.title, 22, ''),
          chatBadge: cleanChatBadge(msg.chatBadge),
          connected: true,
          joinedAt: now,
          lastSeen: now,
        };

        const room: Room = {
          code,
          hostId: playerId,
          status: 'lobby',
          mapId,
          difficulty,
          gameMode,
          scenario,
          seed: Math.floor(Math.random() * 1_000_000_000),
          seq: 0,
          speedLocked: globalSpeedLock,
          createdAt: now,
          players: new Map([[playerId, player]]),
          cleanupTimer: null,
        };
        rooms.set(code, room);
        meta.playerId = playerId;
        meta.roomCode = code;
        addSocketToRoom(code, ws);
        broadcastRoomState(room);

        // M7: Optional auto-announcement to configured Telegram group
        if (TELEGRAM_GROUP_CHAT_ID && TELEGRAM_BOT_TOKEN) {
          const inviteUrl = buildLaunchUrl({ room: code });
          void tgApiCall('sendMessage', {
            chat_id: TELEGRAM_GROUP_CHAT_ID,
            text: `⚔️ ${player.name} yangi jang xonasi ochdi!\n🔑 Xona kodi: ${code}`,
            reply_markup: inviteUrl
              ? { inline_keyboard: [[{ text: `🎮 Kirish (${code})`, url: inviteUrl }]] }
              : undefined,
          });
        }
        return;
      }

      if (type === 'room:join') {
        const code = cleanCode(msg.code);
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: 'Room not found' });
          return;
        }
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = null;
        }

        // Reconnect support with player token (ONLY if previous entry still exists and was disconnected)
        const token = typeof msg.token === 'string' ? msg.token : '';
        const existing = token
          ? Array.from(room.players.values()).find((p) => p.token === token)
          : undefined;

        removeSocketFromRoom(ws, false);

        if (existing) {
          existing.connected = true;
          existing.lastSeen = now;
          meta.playerId = existing.id;
          meta.roomCode = code;
          addSocketToRoom(code, ws);
          broadcastRoomState(room);
          return;
        }

        if (room.players.size >= 12) {
          sendJson(ws, { type: 'room:error', message: 'Room is full' });
          return;
        }

        const playerId = crypto.randomUUID();
        const newToken = crypto.randomBytes(12).toString('hex');
        const requestedIso = cleanIso(msg.iso, '860');
        const assignedIso = pickUniqueIsoForRoom(room, requestedIso);
        if (!assignedIso) {
          sendJson(ws, { type: 'room:error', message: "Xonada bo'sh davlat qolmadi" });
          return;
        }
        const player: RoomPlayer = {
          id: playerId,
          token: newToken,
          name: cleanText(msg.name, 18, 'Commander'),
          iso: assignedIso,
          color: cleanColor(msg.color),
          avatarId: cleanAvatarId(msg.avatarId),
          avatarPhoto: cleanAvatarPhoto(msg.avatarPhoto),
          avatarFrame: cleanAvatarFrame(msg.avatarFrame),
          title: cleanText(msg.title, 22, ''),
          chatBadge: cleanChatBadge(msg.chatBadge),
          connected: true,
          joinedAt: now,
          lastSeen: now,
        };
        room.players.set(playerId, player);
        meta.playerId = playerId;
        meta.roomCode = code;
        addSocketToRoom(code, ws);
        broadcastRoomState(room);
        if (assignedIso !== requestedIso) {
          sendJson(ws, {
            type: 'room:error',
            message: `Tanlagan davlatingiz band edi — sizga boshqa bo'sh davlat berildi!`,
          });
        }
        return;
      }

      if (type === 'room:leave') {
        removeSocketFromRoom(ws, true);
        return;
      }

      if (!meta.roomCode || !meta.playerId) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
      if (!player) return;

      if (type === 'room:update_profile') {
        if (msg.name !== undefined) player.name = cleanText(msg.name, 18, player.name);
        if (msg.iso !== undefined) {
          const desired = cleanIso(msg.iso, player.iso);
          const takenByOther = Array.from(room.players.values()).some(
            (p) => p.id !== player.id && p.iso === desired
          );
          if (!takenByOther) {
            player.iso = desired;
            if (msg.color !== undefined) player.color = cleanColor(msg.color);
          } else {
            sendJson(ws, { type: 'room:error', message: 'Bu davlat band! Boshqa davlat tanlang.' });
          }
        } else if (msg.color !== undefined) {
          player.color = cleanColor(msg.color);
        }
        if (msg.avatarId !== undefined) player.avatarId = cleanAvatarId(msg.avatarId);
        if (msg.avatarPhoto !== undefined) player.avatarPhoto = cleanAvatarPhoto(msg.avatarPhoto);
        if (msg.avatarFrame !== undefined) player.avatarFrame = cleanAvatarFrame(msg.avatarFrame);
        if (msg.title !== undefined) player.title = cleanText(msg.title, 22, '');
        if (msg.chatBadge !== undefined) player.chatBadge = cleanChatBadge(msg.chatBadge);
        player.lastSeen = now;
        broadcastRoomState(room);
        return;
      }

      if (type === 'rtc:speaking') {
        broadcastToRoom(room.code, {
          type: 'rtc:speaking',
          playerId: player.id,
          speaking: Boolean(msg.speaking),
        });
        return;
      }

      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        const targetPlayerId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : '';
        if (!targetPlayerId || targetPlayerId === player.id || !room.players.has(targetPlayerId)) {
          return;
        }
        const sockets = roomSockets.get(room.code);
        if (!sockets) return;
        for (const peerWs of sockets) {
          const peerMeta = socketMeta.get(peerWs);
          if (peerMeta?.playerId === targetPlayerId) {
            sendJson(peerWs, {
              type,
              fromPlayerId: player.id,
              sdp: type === 'rtc:ice' ? undefined : msg.sdp,
              candidate: type === 'rtc:ice' ? msg.candidate : undefined,
            });
            break;
          }
        }
        return;
      }

      if (type === 'room:set_map') {
        if (room.hostId !== player.id) return;
        if (VALID_MAPS.has(msg.mapId as MapPresetId)) room.mapId = msg.mapId as MapPresetId;
        if (VALID_DIFFS.has(msg.difficulty as Difficulty)) {
          room.difficulty = msg.difficulty as Difficulty;
        }
        if (VALID_GAME_MODES.has(String(msg.gameMode))) {
          room.gameMode = String(msg.gameMode) as 'classic' | 'medieval' | 'sandbox';
        }
        if (VALID_SCENARIOS.has(String(msg.scenario))) {
          room.scenario = String(msg.scenario) as 'modern' | '1400' | '1914' | 'grand_war';
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:start') {
        if (room.hostId !== player.id) return;
        ensureUniqueRoomIsos(room);
        room.status = 'playing';
        room.seed = Math.floor(Math.random() * 1_000_000_000);
        room.seq = 0;
        broadcastRoomState(room, 'room:started');
        return;
      }

      if (type === 'room:action') {
        if (room.status !== 'playing') return;
        const sanitized = sanitizeAction(msg.action);
        if (!sanitized) return;
        room.seq += 1;
        broadcastToRoom(
          room.code,
          {
            type: 'room:action',
            seq: room.seq,
            fromPlayerId: player.id,
            fromIso: player.iso,
            fromName: player.name,
            action: sanitized,
            serverTs: now,
          },
          sanitized.kind === 'chat' ? undefined : ws
        );
      }
    });

    ws.on('close', () => {
      globalSockets.delete(ws);
      if (globalVoicePeers.delete(globalPeerId)) {
        broadcastGlobalVoicePeers();
      }
      removeSocketFromRoom(ws, false);
    });

    ws.on('error', () => {
      globalSockets.delete(ws);
      if (globalVoicePeers.delete(globalPeerId)) {
        broadcastGlobalVoicePeers();
      }
      removeSocketFromRoom(ws, false);
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Worldball Conquest server listening on http://0.0.0.0:${PORT}`);
    setTimeout(() => {
      if (!pollingStopped) void initTelegramBot();
    }, 1500);
  });

  const shutdown = () => {
    pollingStopped = true;
    wss.close();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
