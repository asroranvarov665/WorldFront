import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  LogOut,
  Map as MapIcon,
  Palette,
  Play,
  Plus,
  Search,
  Send,
  Shield,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { SCENARIOS, ScenarioId } from '../game/content';
import { QUICK_PICK_ISOS } from '../game/countryMeta';
import { DEFAULT_CUSTOM_FLAG, registerCustomFlag } from '../game/empires';
import { RoomState } from '../game/multiplayer';
import { SavedPrefs } from '../game/storage';
import {
  TelegramStatus,
  TelegramUser,
  buildSafeBotUrl,
  shareRoomInTelegram,
} from '../game/telegram';
import {
  CustomFlagConfig,
  CustomFlagPattern,
  Difficulty,
  GameMode,
  Lang,
  MAP_PRESETS,
  MapPresetId,
  Nation,
  UI_TEXT,
} from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

const FLAG_PATTERNS: CustomFlagPattern[] = ['tricolor', 'bicolor', 'crescent', 'cross', 'star', 'stripes'];
const FLAG_COLORS = ['#1e3a8a', '#dc2626', '#059669', '#facc15', '#f97316', '#7c3aed', '#0ea5e9', '#f8fafc', '#111827'];

interface TitleOverlayProps {
  nations: Nation[];
  prefs: SavedPrefs;
  lang: Lang;
  mapId: MapPresetId;
  room: RoomState | null;
  selfId: string;
  initialRoomCode: string;
  initialGameMode?: GameMode;
  inTelegram?: boolean;
  tgUser?: TelegramUser | null;
  tgStatus?: TelegramStatus;
  wsError: string | null;
  onChangeLang: (lang: Lang) => void;
  onChangeMap: (mapId: MapPresetId, favoriteIso: string) => void;
  onStart: (
    iso: string,
    difficulty: Difficulty,
    playerName: string,
    mapId: MapPresetId,
    gameMode: GameMode,
    customFlag?: CustomFlagConfig,
    scenario?: ScenarioId,
    customMotto?: string
  ) => void;
  onCreateRoom: (iso: string, difficulty: Difficulty, playerName: string, mapId: MapPresetId, color: string) => void;
  onJoinRoom: (code: string, iso: string, playerName: string, color: string) => void;
  onLeaveRoom: () => void;
  onStartRoomMatch: () => void;
  onUpdateRoomProfile: (iso: string, name: string, color: string) => void;
  onSetRoomMap: (mapId: MapPresetId, difficulty: Difficulty) => void;
}

export function TitleOverlay({
  nations,
  prefs,
  lang,
  mapId,
  room,
  selfId,
  initialRoomCode,
  initialGameMode = 'classic',
  inTelegram = false,
  tgUser = null,
  tgStatus,
  wsError,
  onChangeLang,
  onChangeMap,
  onStart,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartRoomMatch,
  onUpdateRoomProfile,
  onSetRoomMap,
}: TitleOverlayProps) {
  const [mode, setMode] = useState<'solo' | 'online'>(initialRoomCode || room ? 'online' : 'solo');
  const [gameMode, setGameMode] = useState<GameMode>(initialGameMode);
  const [scenario, setScenario] = useState<ScenarioId>('modern');
  const [customMotto, setCustomMotto] = useState('');
  const [customFlag, setCustomFlag] = useState<CustomFlagConfig>({ ...DEFAULT_CUSTOM_FLAG });
  const [selectedIso, setSelectedIso] = useState(prefs.favoriteIso || '860');
  const [difficulty, setDifficulty] = useState<Difficulty>(prefs.difficulty || 'normal');
  const [playerName, setPlayerName] = useState(() => {
    if (tgUser?.firstName && (!prefs.playerName || prefs.playerName === 'Commander')) {
      return tgUser.firstName.slice(0, 16);
    }
    return prefs.playerName || 'Commander';
  });
  const [search, setSearch] = useState('');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [copied, setCopied] = useState(false);
  const [showTgInfo, setShowTgInfo] = useState(false);
  const tgBotUrl = buildSafeBotUrl(tgStatus?.botUsername);

  const t = UI_TEXT[lang];
  const isHost = Boolean(room && room.hostId === selfId);

  // Keep live preview flag registered when designing a custom nation
  registerCustomFlag('CUSTOM_PREVIEW', customFlag);

  useEffect(() => {
    if (room) setMode('online');
  }, [room]);

  const selectedNation = useMemo(
    () => nations.find((n) => n.iso === selectedIso) || nations.find((n) => n.iso === '860') || nations[0],
    [nations, selectedIso]
  );

  const visibleNations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      const quick = QUICK_PICK_ISOS.map((iso) => nations.find((n) => n.iso === iso)).filter(
        (n): n is Nation => Boolean(n)
      );
      if (quick.length >= 6) {
        if (selectedNation && !quick.some((n) => n.iso === selectedNation.iso)) {
          return [selectedNation, ...quick.slice(0, 15)];
        }
        return quick;
      }
      return nations.slice(0, 16);
    }
    return nations
      .filter((n) => n.name.toLowerCase().includes(q) || n.nameUz.toLowerCase().includes(q))
      .slice(0, 16);
  }, [nations, search, selectedNation]);

  const handleMapSelect = (nextMap: MapPresetId) => {
    const preset = MAP_PRESETS.find((p) => p.id === nextMap);
    const nextIso =
      nextMap === 'europe' && !nations.some((n) => n.iso === selectedIso)
        ? preset?.defaultIso || '804'
        : preset?.defaultIso && nextMap !== 'world' && selectedIso === '840'
          ? preset.defaultIso
          : selectedIso;
    setSelectedIso(nextIso);
    onChangeMap(nextMap, nextIso);
    if (room && isHost) {
      onSetRoomMap(nextMap, difficulty);
    }
  };

  const handlePickCountry = (iso: string) => {
    setSelectedIso(iso);
    if (room) {
      const n = nations.find((x) => x.iso === iso);
      onUpdateRoomProfile(iso, playerName, n?.color || '#38bdf8');
    }
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    if (inTelegram && shareRoomInTelegram(room.code, tgStatus?.botUsername || null, lang)) {
      return;
    }
    const url =
      buildSafeBotUrl(tgStatus?.botUsername, `room_${room.code}`) ||
      `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-gradient-to-b from-[#0b1757]/50 via-[#0b1757]/28 to-[#0b1757]/68 backdrop-blur-[2px] pointer-events-auto">
      <div className="w-full max-w-[570px] hud-panel rounded-2xl p-4 sm:p-5 animate-pop-in max-h-[94vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white text-stroke-md leading-tight">
              {t.gameTitle}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-sky-200 mt-0.5">{t.subtitle}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {inTelegram && tgUser ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/35 text-[11px] font-extrabold text-sky-200 max-w-[130px]">
                <Send className="w-3 h-3 shrink-0 text-sky-300" />
                <span className="truncate">{tgUser.firstName}</span>
              </div>
            ) : tgBotUrl ? (
              <a
                href={tgBotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#229ED9]/25 hover:bg-[#229ED9]/40 border border-[#229ED9]/50 text-xs font-extrabold text-sky-100 transition-colors"
              >
                <Send className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden sm:inline">Telegram</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setShowTgInfo((v) => !v)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors ${
                  showTgInfo
                    ? 'bg-[#229ED9]/35 border-sky-300 text-white'
                    : 'bg-[#229ED9]/15 hover:bg-[#229ED9]/30 border-[#229ED9]/40 text-sky-200'
                }`}
                title="Telegram Bot"
              >
                <Send className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden sm:inline">TG Bot</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeLang(lang === 'uz' ? 'en' : 'uz')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-extrabold text-white cursor-pointer shrink-0 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang.toUpperCase()}
            </button>
          </div>
        </div>

        {showTgInfo && !inTelegram && !tgBotUrl && (
          <div className="mt-2.5 p-3 rounded-xl bg-[#0f2347]/95 border border-sky-400/35 text-xs text-sky-100 relative">
            <button
              type="button"
              onClick={() => setShowTgInfo(false)}
              className="absolute top-2 right-2 p-0.5 rounded hover:bg-white/10 text-sky-200 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="font-black text-sky-200 flex items-center gap-1.5 pr-6">
              <Send className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Telegram bot ulash (3 qadam)' : 'Connect Telegram Bot (3 steps)'}
            </div>
            <ol className="mt-1.5 space-y-1 text-[11px] text-slate-200 list-decimal list-inside">
              <li>
                {lang === 'uz'
                  ? "Telegram'da @BotFather ga kirib /newbot yuboring va tokenni oling."
                  : 'Open @BotFather in Telegram, send /newbot, and copy your bot token.'}
              </li>
              <li>
                {lang === 'uz'
                  ? "AI Studio → Settings → Secrets bo'limiga TELEGRAM_BOT_TOKEN qo'shing."
                  : 'Add TELEGRAM_BOT_TOKEN in AI Studio Settings → Secrets.'}
              </li>
              <li>
                {lang === 'uz'
                  ? "Serverni qayta ishga tushiring — /start, /play, /room, /top avtomatik ishlaydi!"
                  : 'Restart the server — /start, /play, /room, and /top work automatically!'}
              </li>
            </ol>
          </div>
        )}

        {/* Mode Switcher: Solo | Online */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 bg-[#120e30]/90 p-1 rounded-xl border border-indigo-400/25">
          <button
            type="button"
            onClick={() => {
              if (!room) setMode('solo');
            }}
            className={`py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              mode === 'solo'
                ? 'bg-amber-400 text-[#1b1236] shadow'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            {t.soloMode}
          </button>
          <button
            type="button"
            onClick={() => setMode('online')}
            className={`py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              mode === 'online'
                ? 'bg-sky-500 text-white shadow'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {t.onlineMode}
          </button>
        </div>

        {/* 3 Game Modes: Classic / Medieval / Sandbox + Historical Scenario + Victory Motto */}
        {mode === 'solo' && (
          <>
            <div className="mt-2 grid grid-cols-3 gap-1.5 bg-[#120e30]/90 p-1 rounded-xl border border-indigo-400/25">
              {(
                [
                  { id: 'classic', label: t.modeClassic, Icon: Shield, activeCls: 'bg-sky-500 text-white' },
                  { id: 'medieval', label: t.modeMedieval, Icon: Swords, activeCls: 'bg-amber-600 text-white' },
                  { id: 'sandbox', label: t.modeSandbox, Icon: Palette, activeCls: 'bg-emerald-600 text-white' },
                ] as const
              ).map(({ id, label, Icon, activeCls }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGameMode(id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                    gameMode === id ? `${activeCls} shadow` : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            {gameMode !== 'sandbox' && (
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-1 bg-[#120e30]/85 p-1 rounded-xl border border-indigo-400/20">
                {SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setScenario(sc.id);
                      setGameMode(sc.recommendedMode);
                    }}
                    title={sc.desc[lang]}
                    className={`py-1 px-2 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer truncate ${
                      scenario === sc.id
                        ? 'bg-white/18 text-white ring-1 ring-amber-300'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {sc.label[lang]}
                  </button>
                ))}
              </div>
            )}

            <input
              type="text"
              maxLength={60}
              value={customMotto}
              onChange={(e) => setCustomMotto(e.target.value)}
              placeholder={t.mottoLabel}
              className="mt-2 w-full px-3 py-1.5 rounded-lg bg-[#151238]/90 border border-indigo-400/25 text-xs font-semibold text-amber-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </>
        )}

        {/* Online Lobby Active View */}
        {mode === 'online' && room && (
          <div className="mt-3 p-3 rounded-xl bg-[#131032]/90 border border-sky-400/35 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase text-sky-300">{t.roomCode}:</span>
                <span className="font-mono text-lg font-black tracking-widest text-amber-300">
                  {room.code}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 text-[11px] font-bold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? t.linkCopied : t.copyLink}
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="p-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-200 cursor-pointer"
                  title={t.leaveRoom}
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {t.playersInRoom} ({room.players.length}/12)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[112px] overflow-y-auto">
              {room.players.map((pl) => {
                const nat = nations.find((n) => n.iso === pl.iso);
                return (
                  <div
                    key={pl.id}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border ${
                      pl.id === selfId
                        ? 'bg-amber-400/20 border-amber-300/60'
                        : 'bg-[#1f1a4d]/80 border-indigo-400/20'
                    }`}
                  >
                    <FlagBallIcon iso={pl.iso} size={20} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-extrabold text-white truncate flex items-center gap-1">
                        {pl.id === room.hostId && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                        <span className="truncate">{pl.name}</span>
                      </div>
                      <div className="text-[9px] text-slate-300 truncate">
                        {nat ? (lang === 'uz' ? nat.nameUz : nat.name) : pl.iso}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Online Create / Join Panel when not yet inside a room */}
        {mode === 'online' && !room && (
          <div className="mt-3 p-3 rounded-xl bg-[#131032]/85 border border-sky-400/30 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() =>
                  onCreateRoom(
                    selectedNation?.iso || '860',
                    difficulty,
                    playerName,
                    mapId,
                    selectedNation?.color || '#38bdf8'
                  )
                }
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs sm:text-sm font-black cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                {t.createRoom}
              </button>
              <div className="flex items-center gap-1.5 flex-1">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t.roomCode}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#211c4f] border border-indigo-400/35 text-xs sm:text-sm font-mono font-bold text-white uppercase tracking-wider placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <button
                  type="button"
                  disabled={joinCode.trim().length < 4}
                  onClick={() =>
                    onJoinRoom(
                      joinCode,
                      selectedNation?.iso || '860',
                      playerName,
                      selectedNation?.color || '#38bdf8'
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs sm:text-sm font-black cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  {t.joinRoom}
                </button>
              </div>
            </div>
            {wsError && <div className="text-[11px] font-bold text-rose-300">{wsError}</div>}
          </div>
        )}

        {/* Map Preset Picker */}
        <div className="mt-3 flex items-center gap-1.5 bg-[#141033]/90 p-1 rounded-xl border border-indigo-400/25 overflow-x-auto">
          <MapIcon className="w-4 h-4 text-sky-300 ml-1.5 shrink-0" />
          {MAP_PRESETS.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={Boolean(room && !isHost)}
              onClick={() => handleMapSelect(m.id)}
              className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-colors ${
                mapId === m.id
                  ? 'bg-sky-500 text-white shadow'
                  : 'text-slate-300 hover:bg-white/10'
              } ${room && !isHost ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              {m.label[lang]}
            </button>
          ))}
        </div>

        {/* Custom Nation Designer for Sandbox Mode OR Standard Country Picker */}
        {mode === 'solo' && gameMode === 'sandbox' ? (
          <div className="mt-2.5 p-3 rounded-xl bg-[#131032]/90 border border-emerald-400/35 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <FlagBallIcon
                  key={`${customFlag.pattern}-${customFlag.primaryColor}-${customFlag.secondaryColor}-${customFlag.accentColor}`}
                  iso="CUSTOM_PREVIEW"
                  size={52}
                  isPlayer
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                  {t.customName}
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={customFlag.name}
                  onChange={(e) => setCustomFlag((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#211c4f] border border-indigo-400/35 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                {t.customFlag}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                {FLAG_PATTERNS.map((pat) => (
                  <button
                    key={pat}
                    type="button"
                    onClick={() => setCustomFlag((prev) => ({ ...prev, pattern: pat }))}
                    className={`py-1 rounded-lg text-[10px] font-extrabold capitalize cursor-pointer transition-colors ${
                      customFlag.pattern === pat
                        ? 'bg-emerald-500 text-white'
                        : 'bg-[#211c4e] text-slate-300 hover:bg-[#2f286c]'
                    }`}
                  >
                    {pat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { key: 'primaryColor', label: t.customPrimary },
                  { key: 'secondaryColor', label: t.customSecondary },
                  { key: 'accentColor', label: t.customAccent },
                ] as const
              ).map(({ key, label }) => (
                <div key={key}>
                  <div className="text-[9px] font-bold uppercase text-slate-400 mb-1">{label}</div>
                  <div className="flex flex-wrap gap-1">
                    {FLAG_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCustomFlag((prev) => ({ ...prev, [key]: hex }))}
                        className={`w-5 h-5 rounded-md cursor-pointer border ${
                          customFlag[key] === hex ? 'border-white scale-110 ring-1 ring-amber-300' : 'border-black/40'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={hex}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Selected Country Showcase + Name */}
            <div className="mt-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-2.5 rounded-xl bg-[#131032]/85 border border-indigo-400/25">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {selectedNation && <FlagBallIcon iso={selectedNation.iso} size={44} isPlayer />}
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {t.pickCountry}
                  </div>
                  <div className="text-base sm:text-lg font-black text-white truncate">
                    {selectedNation ? (lang === 'uz' ? selectedNation.nameUz : selectedNation.name) : ''}
                  </div>
                </div>
              </div>

              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => {
                  const v = e.target.value;
                  setPlayerName(v);
                  if (room) {
                    onUpdateRoomProfile(selectedIso, v, selectedNation?.color || '#38bdf8');
                  }
                }}
                placeholder={t.playerName}
                aria-label={t.playerName}
                className="sm:w-[155px] px-3 py-2 rounded-lg bg-[#211c4f] border border-indigo-400/35 text-sm font-bold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {/* Search + Country Grid */}
            <div className="mt-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchCountry}
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#151238]/90 border border-indigo-400/25 text-xs sm:text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>

              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-[132px] overflow-y-auto pr-0.5">
                {visibleNations.map((n) => {
                  const active = n.iso === selectedNation?.iso;
                  return (
                    <button
                      key={n.iso}
                      type="button"
                      onClick={() => handlePickCountry(n.iso)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400/25 ring-2 ring-amber-300 text-white'
                          : 'bg-[#211c4e]/75 hover:bg-[#2f286c] text-slate-200'
                      }`}
                    >
                      <FlagBallIcon iso={n.iso} size={20} />
                      <span className="text-[11px] font-bold truncate">
                        {lang === 'uz' ? n.nameUz : n.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Difficulty + Start / Host Start */}
        <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-1 bg-[#141033]/90 p-1 rounded-xl border border-indigo-400/25 shrink-0">
            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                disabled={Boolean(room && !isHost)}
                onClick={() => {
                  setDifficulty(d);
                  if (room && isHost) onSetRoomMap(mapId, d);
                }}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                  difficulty === d
                    ? d === 'easy'
                      ? 'bg-emerald-500 text-white'
                      : d === 'hard'
                        ? 'bg-rose-500 text-white'
                        : 'bg-sky-500 text-white'
                    : 'text-slate-300 hover:bg-white/10'
                } ${room && !isHost ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {t[d]}
              </button>
            ))}
          </div>

          {mode === 'solo' ? (
            <button
              type="button"
              onClick={() =>
                onStart(
                  gameMode === 'sandbox' ? 'CUSTOM_PLAYER' : selectedNation?.iso || '860',
                  difficulty,
                  gameMode === 'sandbox' ? customFlag.name || playerName : playerName,
                  mapId,
                  gameMode,
                  gameMode === 'sandbox' ? customFlag : undefined,
                  scenario,
                  customMotto
                )
              }
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#1b1236] font-black text-base shadow-[0_4px_0_#92400e] active:translate-y-0.5 active:shadow-[0_2px_0_#92400e] transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-[#1b1236]" />
              {t.startGame}
            </button>
          ) : room && isHost ? (
            <button
              type="button"
              onClick={onStartRoomMatch}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-b from-emerald-300 to-emerald-500 hover:from-emerald-200 hover:to-emerald-400 text-[#052e16] font-black text-base shadow-[0_4px_0_#14532d] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-[#052e16]" />
              {t.startMatch}
            </button>
          ) : room ? (
            <div className="flex-1 py-2.5 px-4 rounded-xl bg-[#1a1640] border border-sky-400/30 text-center text-xs sm:text-sm font-bold text-sky-200">
              {t.waitingHost}
            </div>
          ) : (
            <div className="flex-1 py-2.5 px-4 rounded-xl bg-[#1a1640]/80 border border-indigo-400/20 text-center text-xs font-bold text-slate-300">
              {t.createRoom} / {t.joinRoom}
            </div>
          )}
        </div>

        <div className="mt-3 pt-2 border-t border-indigo-400/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="truncate">{t.hintDesktop}</span>
          {(prefs.matches > 0 || prefs.wins > 0) && (
            <span className="flex items-center gap-1 font-mono tabular-nums text-amber-200 shrink-0">
              <Trophy className="w-3 h-3" />
              {prefs.wins} {t.wins} · {prefs.bestWorldPct.toFixed(1)}% {t.best}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
