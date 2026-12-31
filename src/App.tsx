import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bot,
  Brush,
  Check,
  ChevronDown,
  Copy,
  Crosshair,
  Crown,
  Download,
  FastForward,
  FlaskConical,
  Globe,
  History,
  Maximize2,
  Mic,
  MicOff,
  Pause,
  PenTool,
  Play,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActionDock } from './components/ActionDock';
import { BottomHud } from './components/BottomHud';
import { EmoteChatBar } from './components/EmoteChatBar';
import { EmpireRiseBanner } from './components/EmpireRiseBanner';
import { EndModal } from './components/EndModal';
import { GameCanvas } from './components/GameCanvas';
import { GeneralsPanel, ShopPanel } from './components/GeneralsShopPanels';
import { LeaderCaptureModal } from './components/LeaderCaptureModal';
import { Leaderboard } from './components/Leaderboard';
import { NationInspector } from './components/NationInspector';
import { NewsFeed } from './components/NewsFeed';
import { ReplayModal } from './components/ReplayModal';
import { RoomVoiceBar } from './components/RoomVoiceBar';
import { CoalitionPanel, TechPanel } from './components/TechCoalitionModals';
import { TitleOverlay } from './components/TitleOverlay';
import { sound } from './game/audio';
import { ScenarioId } from './game/content';
import { GameEngine } from './game/engine';
import { MultiplayerClient, RoomState } from './game/multiplayer';
import { loadPrefs, savePrefs } from './game/storage';
import {
  TelegramStatus,
  TelegramUser,
  fetchTelegramStatus,
  initTelegramWebApp,
  setTelegramClosingConfirm,
  shareRoomInTelegram,
  submitTelegramScore,
  telegramHaptic,
  verifyTelegramAuth,
} from './game/telegram';
import { VoiceChatManager } from './game/voiceChat';
import {
  BUILDING_DEFS,
  CustomFlagConfig,
  Difficulty,
  GameMode,
  HudSnapshot,
  Lang,
  MapPresetId,
  UI_TEXT,
} from './game/types';

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const tgLaunch = useMemo(() => initTelegramWebApp(), []);
  const initialRoomCode = tgLaunch.startRoomCode;

  const [lang, setLang] = useState<Lang>(() => {
    if (tgLaunch.inTelegram && tgLaunch.user?.languageCode?.toLowerCase().startsWith('en')) return 'en';
    if (tgLaunch.inTelegram && tgLaunch.user?.languageCode?.toLowerCase().startsWith('uz')) return 'uz';
    return initialPrefs.lang;
  });
  const [mapId, setMapId] = useState<MapPresetId>(initialPrefs.favoriteMap || 'world');
  const [muted, setMuted] = useState<boolean>(initialPrefs.muted);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [selfId, setSelfId] = useState('');
  const [wsError, setWsError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showTech, setShowTech] = useState(false);
  const [showCoalition, setShowCoalition] = useState(false);
  const [showGenerals, setShowGenerals] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const [showEmpireMenu, setShowEmpireMenu] = useState(false);
  const [tgUser, setTgUser] = useState<TelegramUser | null>(tgLaunch.user);
  const [tgStatus, setTgStatus] = useState<TelegramStatus>({
    configured: false,
    botUsername: null,
    mode: 'unconfigured',
    players: 0,
  });
  const [micOn, setMicOn] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(() => new Set());
  const [mutedPeerIds, setMutedPeerIds] = useState<Set<string>>(() => new Set());

  const engineRef = useRef<GameEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const scoreSentRef = useRef(false);

  if (!engineRef.current) {
    sound.setMuted(initialPrefs.muted);
    const eng = new GameEngine((snapshot) => setHud(snapshot), initialPrefs.favoriteMap || 'world');
    eng.lang = initialPrefs.lang;
    engineRef.current = eng;
  }

  const engine = engineRef.current;

  useEffect(() => {
    let active = true;
    void fetchTelegramStatus().then((s) => {
      if (active) setTgStatus(s);
    });
    if (tgLaunch.initData) {
      void verifyTelegramAuth(tgLaunch.initData).then((verified) => {
        if (active && verified) {
          setTgUser(verified);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [tgLaunch.initData]);

  useEffect(() => {
    if (!tgLaunch.inTelegram) return;
    setTelegramClosingConfirm(hud?.phase === 'playing');
  }, [hud?.phase, tgLaunch.inTelegram]);

  useEffect(() => {
    if (!hud) return;
    if (hud.phase === 'playing') {
      scoreSentRef.current = false;
      return;
    }
    if ((hud.phase === 'victory' || hud.phase === 'defeat') && !scoreSentRef.current) {
      scoreSentRef.current = true;
      telegramHaptic(hud.phase === 'victory' ? 'success' : 'error');
      if (tgLaunch.initData) {
        const p = hud.player;
        void submitTelegramScore({
          initData: tgLaunch.initData,
          won: hud.phase === 'victory',
          worldPct: p?.worldPct ?? 0,
          conquered: p?.tiles ?? 0,
        });
      }
    }
  }, [hud, tgLaunch.initData]);

  useEffect(() => {
    const voice = new VoiceChatManager({
      sendSignal: (type, targetPlayerId, payload) => {
        mpRef.current?.sendVoiceSignal(type, targetPlayerId, payload);
      },
      sendSpeaking: (speaking) => {
        mpRef.current?.sendSpeaking(speaking);
      },
      onSpeakingChange: (playerId, speaking) => {
        setSpeakingIds((prev) => {
          const next = new Set(prev);
          if (speaking) next.add(playerId);
          else next.delete(playerId);
          return next;
        });
      },
      onMicStateChange: (enabled, err) => {
        setMicOn(enabled);
        setMicError(err || null);
      },
    });
    voiceRef.current = voice;

    const mp = new MultiplayerClient({
      onRoomState: (nextRoom, id) => {
        setRoom(nextRoom);
        setSelfId(id);
        setWsError(null);
        if (nextRoom) {
          setMapId(nextRoom.mapId);
          engine.switchMapPreview(nextRoom.mapId, nextRoom.players.find((p) => p.id === id)?.iso || '860');
          void voice.syncPeers(id, nextRoom.players.map((p) => p.id));
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('room', nextRoom.code);
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore history errors
          }
        } else {
          voice.dispose();
          setSpeakingIds(new Set());
          setMutedPeerIds(new Set());
        }
      },
      onRoomStarted: (startedRoom, id) => {
        setRoom(startedRoom);
        setSelfId(id);
        const me = startedRoom.players.find((p) => p.id === id);
        const remoteIsos = startedRoom.players.filter((p) => p.id !== id).map((p) => p.iso);
        engine.setMultiplayerRoster(remoteIsos);
        engine.onLocalAction = (action) => mp.sendAction(action);
        setMapId(startedRoom.mapId);
        void voice.syncPeers(id, startedRoom.players.map((p) => p.id));
        engine.startFromTitle(
          me?.iso || '860',
          startedRoom.difficulty,
          me?.name || initialPrefs.playerName || 'Commander',
          startedRoom.mapId
        );
      },
      onAction: (evt) => {
        engine.applyRemoteAction(evt.fromIso, evt.action);
      },
      onVoiceSignal: (signal) => {
        void voice.handleSignal(signal);
      },
      onSpeaking: (playerId, speaking) => {
        setSpeakingIds((prev) => {
          const next = new Set(prev);
          if (speaking) next.add(playerId);
          else next.delete(playerId);
          return next;
        });
      },
      onError: (msg) => {
        setWsError(msg);
      },
    });
    mpRef.current = mp;

    return () => {
      engine.onLocalAction = null;
      voice.dispose();
      mp.disconnect();
    };
  }, [engine, initialPrefs.playerName]);

  useEffect(() => {
    engine.emitHud(true);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (engine.phase === 'title') return;

      if (e.code === 'Space') {
        e.preventDefault();
        engine.togglePause();
        return;
      }
      if (e.key === 'Escape') {
        if (engine.activeTool) {
          engine.setActiveTool(null);
        } else {
          engine.togglePause();
        }
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        engine.focusPlayer();
        return;
      }
      if (e.key === 'w' || e.key === 'W') {
        engine.fitWorld();
        return;
      }
      const def = BUILDING_DEFS.find((d) => d.hotkey === e.key.toLowerCase());
      if (def) {
        engine.setActiveTool(def.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine]);

  const handleToggleLang = (next: Lang) => {
    setLang(next);
    engine.setLang(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
    savePrefs({ muted: next });
  };

  const handleChangeMap = (nextMap: MapPresetId, iso: string) => {
    setMapId(nextMap);
    engine.switchMapPreview(nextMap, iso);
  };

  const handleStart = (
    iso: string,
    diff: Difficulty,
    playerName: string,
    nextMap: MapPresetId,
    gameMode: GameMode,
    customFlag?: CustomFlagConfig,
    scenario: ScenarioId = 'modern',
    customMotto = ''
  ) => {
    engine.setMultiplayerRoster([]);
    engine.onLocalAction = null;
    setMapId(nextMap);
    setShowTech(false);
    setShowCoalition(false);
    setShowGenerals(false);
    setShowShop(false);
    setShowReplay(false);
    scoreSentRef.current = false;
    telegramHaptic('medium');
    engine.startFromTitle(iso, diff, playerName, nextMap, gameMode, customFlag, scenario, customMotto);
  };

  const handleRestart = () => {
    const p = engine.getNationById(engine.playerId);
    engine.resetWorld(p?.iso || '860', engine.difficulty, engine.playerName, false, engine.mapId);
  };

  const handleChangeCountry = () => {
    const p = engine.getNationById(engine.playerId);
    engine.resetWorld(p?.iso || '860', engine.difficulty, engine.playerName, true, engine.mapId);
  };

  const handleCopyRoomLink = async () => {
    if (!room) return;
    if (tgLaunch.inTelegram && shareRoomInTelegram(room.code, tgStatus.botUsername, lang)) {
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      engine.showToast(UI_TEXT[lang].linkCopied, '#38bdf8', 1.8);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const t = UI_TEXT[lang];
  const prefs = loadPrefs();
  const activeToolDef = hud?.activeTool ? BUILDING_DEFS.find((d) => d.id === hud.activeTool) : null;

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#0a1652]">
      {/* Live Full-Viewport World Conquest Canvas */}
      <GameCanvas engine={engine} />

      {/* Title Screen Overlay floating over live map */}
      {hud?.phase === 'title' && (
        <TitleOverlay
          nations={engine.nations}
          prefs={prefs}
          lang={lang}
          mapId={mapId}
          room={room}
          selfId={selfId}
          initialRoomCode={initialRoomCode}
          initialGameMode={tgLaunch.startMode || 'classic'}
          inTelegram={tgLaunch.inTelegram}
          tgUser={tgUser}
          tgStatus={tgStatus}
          wsError={wsError}
          onChangeLang={handleToggleLang}
          onChangeMap={handleChangeMap}
          onStart={handleStart}
          onCreateRoom={(iso, diff, name, nextMap, color, avatarId, avatarPhoto) => {
            setWsError(null);
            savePrefs({ playerName: name, avatarId, avatarPhoto });
            mpRef.current?.createRoom({ name, iso, mapId: nextMap, difficulty: diff, color, avatarId, avatarPhoto });
          }}
          onJoinRoom={(code, iso, name, color, avatarId, avatarPhoto) => {
            setWsError(null);
            savePrefs({ playerName: name, avatarId, avatarPhoto });
            mpRef.current?.joinRoom({ code, name, iso, color, avatarId, avatarPhoto });
          }}
          onLeaveRoom={() => {
            voiceRef.current?.dispose();
            setSpeakingIds(new Set());
            setMutedPeerIds(new Set());
            mpRef.current?.leaveRoom();
            engine.onLocalAction = null;
            engine.setMultiplayerRoster([]);
          }}
          onStartRoomMatch={() => mpRef.current?.startMatch()}
          onUpdateRoomProfile={(iso, name, color, avatarId, avatarPhoto) => {
            mpRef.current?.updateProfile({ iso, name, color, avatarId, avatarPhoto });
          }}
          onSetRoomMap={(nextMap, diff) => {
            mpRef.current?.setMap(nextMap, diff);
          }}
          onSaveProfile={(next) => {
            savePrefs({ playerName: next.name, avatarId: next.avatarId, avatarPhoto: next.avatarPhoto });
          }}
          speakingIds={speakingIds}
          mutedPeerIds={mutedPeerIds}
          micOn={micOn}
          micError={micError}
          onToggleMic={() => {
            if (!room) return;
            void voiceRef.current?.toggleMic(selfId, room.players.map((p) => p.id));
          }}
          onToggleMutePeer={(playerId) => {
            const nowMuted = voiceRef.current?.togglePeerMute(playerId);
            setMutedPeerIds((prev) => {
              const next = new Set(prev);
              if (nowMuted) next.add(playerId);
              else next.delete(playerId);
              return next;
            });
          }}
        />
      )}

      {/* Active In-Game HUD */}
      {hud && hud.phase !== 'title' && (
        <>
          {/* Live Multiplayer Avatars + Country Names + Voice Chat Strip */}
          {room && (
            <RoomVoiceBar
              room={room}
              selfId={selfId}
              nations={engine.nations}
              lang={lang}
              speakingIds={speakingIds}
              mutedPeerIds={mutedPeerIds}
              micOn={micOn}
              micError={micError}
              onToggleMic={() => {
                void voiceRef.current?.toggleMic(selfId, room.players.map((p) => p.id));
              }}
              onToggleMutePeer={(playerId) => {
                const nowMuted = voiceRef.current?.togglePeerMute(playerId);
                setMutedPeerIds((prev) => {
                  const next = new Set(prev);
                  if (nowMuted) next.add(playerId);
                  else next.delete(playerId);
                  return next;
                });
              }}
            />
          )}

          {/* Minimal Top-Left Control Bar */}
          <div className="fixed top-3 left-3 z-20 flex items-center gap-1.5 pointer-events-auto flex-wrap">
            <button
              type="button"
              onClick={() => engine.togglePause()}
              className="hud-panel h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-extrabold text-white hover:bg-white/15 transition-colors cursor-pointer"
              title={t.menu}
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.menu}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              className="hud-panel h-9 w-9 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Sound"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
            </button>
            <button
              type="button"
              onClick={() => engine.toggleAiVoice()}
              className={`hud-panel h-9 px-2 rounded-xl flex items-center gap-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                hud.aiVoiceOn ? 'text-cyan-200 ring-1 ring-cyan-300/60' : 'text-slate-400 hover:bg-white/15'
              }`}
              title={t.voiceOn}
            >
              {hud.aiVoiceOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => engine.setSpeed(hud.speed === 1 ? 2 : 1)}
              className={`hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-xs font-mono font-extrabold transition-colors cursor-pointer ${
                hud.speed === 2 ? 'text-amber-300 ring-1 ring-amber-300/70' : 'text-white hover:bg-white/15'
              }`}
              title="Speed"
            >
              <FastForward className="w-3.5 h-3.5" />
              {hud.speed}x
            </button>
            <button
              type="button"
              onClick={() => engine.fitWorld()}
              className="hud-panel h-9 w-9 rounded-xl flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
              title={t.fitMap}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engine.focusPlayer()}
              className="hud-panel h-9 w-9 rounded-xl flex items-center justify-center text-amber-300 hover:bg-white/15 transition-colors cursor-pointer"
              title={t.focusMe}
            >
              <Crosshair className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleToggleLang(lang === 'uz' ? 'en' : 'uz')}
              className="hud-panel h-9 px-2.5 rounded-xl hidden sm:flex items-center gap-1 text-[11px] font-extrabold text-sky-200 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang.toUpperCase()}
            </button>

            {room && (
              <button
                type="button"
                onClick={handleCopyRoomLink}
                className="hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-mono font-extrabold text-sky-200 hover:bg-white/15 transition-colors cursor-pointer"
                title={t.copyLink}
              >
                <Users className="w-3.5 h-3.5 text-emerald-300" />
                {room.code} ({room.players.length})
                {copiedCode ? (
                  <Check className="w-3 h-3 text-emerald-300" />
                ) : (
                  <Copy className="w-3 h-3 opacity-70" />
                )}
              </button>
            )}

            {/* Single sleek Imperiya Menu button (A2: cleans up mobile & desktop top bar!) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEmpireMenu((v) => !v)}
                className={`hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-black transition-colors cursor-pointer ${
                  showEmpireMenu || hud.autoGeneralOn
                    ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300'
                    : 'text-amber-200 hover:bg-white/15'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{t.empireMenu}</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {showEmpireMenu && (
                <div className="absolute left-0 top-11 z-40 hud-panel rounded-xl p-1.5 w-[184px] flex flex-col gap-1 animate-pop-in shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTech((v) => !v);
                      setShowCoalition(false);
                      setShowGenerals(false);
                      setShowShop(false);
                      setShowEmpireMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-amber-200 hover:bg-white/10 cursor-pointer text-left"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    {t.techBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGenerals((v) => !v);
                      setShowTech(false);
                      setShowCoalition(false);
                      setShowShop(false);
                      setShowEmpireMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-amber-200 hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Award className="w-3.5 h-3.5" />
                    {t.generalsBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowShop((v) => !v);
                      setShowTech(false);
                      setShowCoalition(false);
                      setShowGenerals(false);
                      setShowEmpireMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-pink-200 hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t.shopBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCoalition((v) => !v);
                      setShowTech(false);
                      setShowGenerals(false);
                      setShowShop(false);
                      setShowEmpireMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-sky-200 hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {t.coalitionBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      engine.toggleAutoGeneral();
                      setShowEmpireMenu(false);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold hover:bg-white/10 cursor-pointer text-left ${
                      hud.autoGeneralOn ? 'text-emerald-300 bg-emerald-500/15' : 'text-slate-200'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    {t.autoAiBtn}: {hud.autoGeneralOn ? 'ON' : 'OFF'}
                  </button>
                  {hud.replayCount > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowReplay(true);
                        setShowEmpireMenu(false);
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-emerald-200 hover:bg-white/10 cursor-pointer text-left"
                    >
                      <History className="w-3.5 h-3.5" />
                      {t.replayBtn}
                    </button>
                  )}
                  <div className="h-px bg-white/10 my-0.5" />
                  <button
                    type="button"
                    onClick={() => {
                      engine.saveCampaign();
                      setShowEmpireMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-sky-200 hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {t.saveBtn}
                  </button>
                  {hud.hasSave && (
                    <button
                      type="button"
                      onClick={() => {
                        engine.loadCampaign();
                        setShowEmpireMenu(false);
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-emerald-200 hover:bg-white/10 cursor-pointer text-left"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t.loadBtn}
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => (hud.planningMode ? engine.executePlannedArrows() : engine.togglePlanningMode())}
              className={`hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                hud.planningMode
                  ? 'bg-amber-400 text-[#1b1236] ring-2 ring-amber-200'
                  : 'text-amber-200 hover:bg-white/15'
              }`}
              title={hud.planningMode ? t.planStop : t.planArrows}
            >
              {hud.planningMode ? <Play className="w-3.5 h-3.5 fill-current" /> : <PenTool className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{hud.planningMode ? t.planStop : t.planArrows}</span>
              {hud.arrowsCount > 0 && (
                <span className="text-[9px] font-mono font-black px-1 rounded bg-black/25">
                  {hud.arrowsCount}
                </span>
              )}
            </button>
            {hud.arrowsCount > 0 && (
              <button
                type="button"
                onClick={() => engine.clearArrows()}
                className="hud-panel h-9 w-9 rounded-xl flex items-center justify-center text-rose-300 hover:bg-white/15 transition-colors cursor-pointer"
                title="Clear arrows"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {hud.satelliteTimer > 0 && (
              <div className="hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-mono font-black text-cyan-200 ring-1 ring-cyan-300/60">
                🛰 {Math.ceil(hud.satelliteTimer)}s
              </div>
            )}

            {hud.blockadedPortsCount > 0 && (
              <div className="hud-panel h-9 px-2 rounded-xl hidden sm:flex items-center gap-1 text-[10px] font-bold text-rose-300 ring-1 ring-rose-400/50">
                ⚓ {t.blockadeLabel}: {hud.blockadedPortsCount}
              </div>
            )}

            {hud.mode === 'sandbox' && (
              <>
                <button
                  type="button"
                  onClick={() => engine.toggleSandboxBrush()}
                  className={`hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                    hud.sandboxBrush
                      ? 'bg-emerald-500 text-white ring-2 ring-emerald-200'
                      : 'text-emerald-200 hover:bg-white/15'
                  }`}
                  title={t.sandboxBrush}
                >
                  <Brush className="w-3.5 h-3.5" />
                </button>
                {hud.sandboxBrush && (
                  <div className="hud-panel h-9 px-1 rounded-xl flex items-center gap-0.5">
                    {(['land', 'water', 'city', 'fort'] as const).map((tool) => (
                      <button
                        key={tool}
                        type="button"
                        onClick={() => engine.setSandboxTool(tool)}
                        className={`h-7 px-2 rounded-lg text-[10px] font-extrabold capitalize cursor-pointer ${
                          hud.sandboxTool === tool ? 'bg-emerald-500 text-white' : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {tool}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => engine.spawnSandboxRival()}
                  className="hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-extrabold text-rose-200 hover:bg-white/15 transition-colors cursor-pointer"
                  title={t.sandboxSpawnRival}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          {/* Selected Rival / Ally Diplomacy & Aid Card */}
          <NationInspector
            hud={hud}
            lang={lang}
            onAttack={(id) => {
              const p = engine.getNationById(engine.playerId);
              if (p) engine.launchAttack(p.id, id, engine.attackRatio);
              engine.emitHud(true);
            }}
            onAlly={(id) => engine.requestAlly(id)}
            onMissile={(id) => engine.fireMissileFromPlayerAtNation(id)}
            onSendTroops={(id) => engine.sendAllyTroops(id)}
            onSendGold={(id) => engine.sendAllyGold(id)}
            onJointAttack={(id) => engine.callAllyAttack(id)}
            onTruce={(id) => engine.signTruce(id)}
            onTradePact={(id) => engine.signTradePact(id)}
            onPropaganda={(id) => engine.runPropaganda(id)}
            onVassal={(id) => engine.makeVassal(id)}
            onUltimatum={(id) => engine.sendUltimatum(id)}
            onClose={() => {
              engine.selectedNationId = 0;
              engine.emitHud(true);
            }}
          />

          {/* A5 Hover Attack Win-Chance Preview */}
          {hud.hoverPreview && !hud.activeTool && !hud.toast && (
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none hidden sm:flex">
              <div className="hud-panel px-3 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-2">
                <span className="text-white">{hud.hoverPreview.name}</span>
                <span
                  className={`font-mono ${
                    hud.hoverPreview.isAlly
                      ? 'text-sky-300'
                      : hud.hoverPreview.winPct >= 60
                        ? 'text-emerald-300'
                        : hud.hoverPreview.winPct >= 40
                          ? 'text-amber-300'
                          : 'text-rose-300'
                  }`}
                >
                  {hud.hoverPreview.isAlly
                    ? t.allied
                    : `${t.winChance}: ${hud.hoverPreview.winPct}%`}
                </span>
              </div>
            </div>
          )}

          {/* Top-Right Leaderboard */}
          <Leaderboard
            hud={hud}
            lang={lang}
            onSelectNation={(id) => {
              const n = engine.getNationById(id);
              if (n && n.alive) {
                engine.targetCamera = {
                  cx: n.centroidX,
                  cy: n.centroidY,
                  zoom: Math.max(engine.targetCamera.zoom, 1.8),
                };
                if (!n.isPlayer) engine.selectedNationId = n.id;
                engine.emitHud(true);
              }
            }}
          />

          {/* Active Placement / Planning / Sandbox Helper or Toast */}
          {(activeToolDef || hud.toast || hud.planningMode || (hud.mode === 'sandbox' && !hud.sandboxFounded)) && (
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <div
                className="hud-panel px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-xl whitespace-nowrap"
                style={{
                  color: hud.toast
                    ? hud.toast.color
                    : hud.planningMode
                      ? '#fde047'
                      : hud.mode === 'sandbox' && !hud.sandboxFounded
                        ? '#4ade80'
                        : activeToolDef?.accent,
                }}
              >
                {hud.toast
                  ? hud.toast.text
                  : hud.planningMode
                    ? t.planHint
                    : hud.mode === 'sandbox' && !hud.sandboxFounded
                      ? t.sandboxHint
                      : activeToolDef
                        ? `${activeToolDef.label[lang]} — ${activeToolDef.desc[lang]} (ESC)`
                        : null}
              </div>
            </div>
          )}

          {/* Tech Research Panel */}
          {showTech && (
            <TechPanel
              hud={hud}
              lang={lang}
              onUpgrade={(branch) => engine.upgradeTech(branch)}
              onClose={() => setShowTech(false)}
            />
          )}

          {/* Coalition Panel */}
          {showCoalition && (
            <CoalitionPanel
              hud={hud}
              lang={lang}
              onForm={(name) => engine.formCoalition(name)}
              onStrike={() => engine.coalitionStrike()}
              onClose={() => setShowCoalition(false)}
            />
          )}

          {/* Generals & Commanders Panel */}
          {showGenerals && (
            <GeneralsPanel
              hud={hud}
              lang={lang}
              onHire={(id) => engine.hireGeneral(id)}
              onClose={() => setShowGenerals(false)}
            />
          )}

          {/* Cosmetic Hat & Aura Shop Panel */}
          {showShop && (
            <ShopPanel
              hud={hud}
              lang={lang}
              onBuyOrEquip={(id) => engine.buyOrEquipCosmetic(id)}
              onClose={() => setShowShop(false)}
            />
          )}

          {/* Left News Feed */}
          <NewsFeed items={hud.news} lang={lang} />

          {/* Quick Emotes & Countryball Speech Chat */}
          <EmoteChatBar lang={lang} onSend={(text) => engine.sendEmote(text)} />

          {/* Bottom Building & Weapon Dock */}
          <ActionDock
            hud={hud}
            lang={lang}
            onSelectTool={(tool) => engine.setActiveTool(tool)}
          />

          {/* Bottom Player Troops / Attack Ratio / Gold HUD */}
          <BottomHud
            hud={hud}
            lang={lang}
            onSetRatio={(r) => engine.setAttackRatio(r)}
            onFocusPlayer={() => engine.focusPlayer()}
          />

          {/* Ornate Empire Rise Banner */}
          {hud.empireRise && (
            <EmpireRiseBanner
              event={hud.empireRise}
              customMotto={hud.customMotto}
              lang={lang}
              onClose={() => engine.dismissEmpireBanner()}
            />
          )}

          {/* Captured Leader Decision Modal (Defect vs Execute) */}
          {hud.capturedLeader && (
            <LeaderCaptureModal
              event={hud.capturedLeader}
              lang={lang}
              onResolve={(choice) => engine.resolveCapturedLeader(choice)}
            />
          )}

          {/* Animated War Replay Modal */}
          {showReplay && hud.replayCount > 0 && (
            <ReplayModal
              frames={engine.replayFrames}
              lang={lang}
              onClose={() => setShowReplay(false)}
            />
          )}

          {/* Pause / Victory / Defeat Modal */}
          <EndModal
            hud={hud}
            lang={lang}
            onResume={() => engine.togglePause()}
            onRestart={handleRestart}
            onChangeCountry={handleChangeCountry}
            onOpenReplay={() => setShowReplay(true)}
          />
        </>
      )}
    </div>
  );
}
