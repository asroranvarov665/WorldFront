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
  Eye,
  FastForward,
  FlaskConical,
  Globe,
  History,
  Lock,
  LogOut,
  Maximize2,
  Moon,
  Music,
  Pause,
  PenTool,
  Play,
  Plus,
  Save,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActionDock } from './components/ActionDock';
import { AdminPanelModal } from './components/AdminPanelModal';
import { BottomHud } from './components/BottomHud';
import { ChannelSubscribeGate } from './components/ChannelSubscribeGate';
import { EmoteChatBar } from './components/EmoteChatBar';
import { EmpireRiseBanner } from './components/EmpireRiseBanner';
import { EndModal } from './components/EndModal';
import { FactoryProductionModal } from './components/FactoryProductionModal';
import { GameCanvas } from './components/GameCanvas';
import { GeneralsPanel, ShopPanel } from './components/GeneralsShopPanels';
import { GlobalLeaderboardModal } from './components/GlobalLeaderboardModal';
import { LeaderCaptureModal } from './components/LeaderCaptureModal';
import { Leaderboard } from './components/Leaderboard';
import { NationInspector } from './components/NationInspector';
import { NewsFeed } from './components/NewsFeed';
import { ReplayModal } from './components/ReplayModal';
import { RoomVoiceBar } from './components/RoomVoiceBar';
import { CoalitionPanel, TechPanel } from './components/TechCoalitionModals';
import { TitleOverlay } from './components/TitleOverlay';
import { TopResourceBar } from './components/TopResourceBar';
import { sound } from './game/audio';
import { getLevelInfo } from './game/avatars';
import { ScenarioId } from './game/content';
import { GameEngine } from './game/engine';
import { GlobalChatMessage, GlobalVoicePeer, MultiplayerClient, RoomState } from './game/multiplayer';
import { ShopItem } from './game/shop';
import { loadPrefs, savePrefs } from './game/storage';
import {
  TelegramStatus,
  TelegramUser,
  checkChannelSubscription,
  fetchTelegramStatus,
  initTelegramWebApp,
  setTelegramClosingConfirm,
  shareMatchResultInTelegram,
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
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showFactory, setShowFactory] = useState(false);
  const [fuizSubscribed, setFuizSubscribed] = useState<boolean>(() => Boolean(initialPrefs.fuizSubscribed));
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

  // Global Chat + Global Voice Chat + Feruza Shop UI refresh state
  const [prefsTick, setPrefsTick] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [selfGlobalId, setSelfGlobalId] = useState('');
  const [globalMessages, setGlobalMessages] = useState<GlobalChatMessage[]>([]);
  const [globalVoicePeers, setGlobalVoicePeers] = useState<GlobalVoicePeer[]>([]);
  const [globalVoiceJoined, setGlobalVoiceJoined] = useState(false);
  const [globalMicEnabled, setGlobalMicEnabled] = useState(false);
  const [globalMicError, setGlobalMicError] = useState<string | null>(null);

  const engineRef = useRef<GameEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const globalVoiceRef = useRef<VoiceChatManager | null>(null);
  const globalSelfIdRef = useRef('');
  const globalVoiceJoinedRef = useRef(false);
  const scoreSentRef = useRef(false);

  if (!engineRef.current) {
    sound.configure({
      muted: initialPrefs.muted,
      musicEnabled: initialPrefs.musicEnabled ?? true,
      musicVolume: initialPrefs.musicVolume ?? 0.45,
      sfxVolume: initialPrefs.sfxVolume ?? 0.85,
    });
    const eng = new GameEngine((snapshot) => setHud(snapshot), initialPrefs.favoriteMap || 'world');
    eng.lang = initialPrefs.lang;
    eng.nightMode = Boolean(initialPrefs.nightMode);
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
      // Automatically skip @FuizStudioGames gate if the player is already subscribed in Telegram
      if (!initialPrefs.fuizSubscribed) {
        void checkChannelSubscription(tgLaunch.initData).then((res) => {
          if (active && res.subscribed) {
            savePrefs({ fuizSubscribed: true });
            setFuizSubscribed(true);
          }
        });
      }
    }
    return () => {
      active = false;
    };
  }, [tgLaunch.initData, initialPrefs.fuizSubscribed]);

  // Global first-gesture audio unlock for mobile Chrome / iOS Safari / Telegram WebView
  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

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
        const saved = loadPrefs();
        const lvl = getLevelInfo(saved.xp || 0, lang);
        void submitTelegramScore({
          initData: tgLaunch.initData,
          won: hud.phase === 'victory',
          worldPct: p?.worldPct ?? 0,
          conquered: p?.tiles ?? 0,
          avatarId: saved.avatarId,
          avatarFrame: saved.avatarFrame,
          level: lvl.level,
        });
      }
    }
  }, [hud, tgLaunch.initData, lang]);

  // Sync admin 2x speed lock from room state into GameEngine
  useEffect(() => {
    engine.setSpeedLocked(Boolean(room?.speedLocked));
  }, [engine, room?.speedLocked]);

  // Sync player & online players' avatars onto the world map Countryballs
  const playerIso = hud?.player?.iso || '';
  useEffect(() => {
    const saved = loadPrefs();
    const list: Array<{ iso: string; avatarId: string; avatarPhoto: string; frame: string }> = [];
    if (room && room.players.length > 0) {
      for (const pl of room.players) {
        list.push({
          iso: pl.iso,
          avatarId: pl.avatarId || 'emperor',
          avatarPhoto: pl.avatarPhoto || '',
          frame: pl.avatarFrame || 'default',
        });
      }
    } else if (playerIso) {
      list.push({
        iso: playerIso,
        avatarId: saved.avatarId || 'emperor',
        avatarPhoto: saved.avatarPhoto || tgUser?.photoUrl || '',
        frame: saved.avatarFrame || 'default',
      });
    }
    engine.setNationAvatars(list);
  }, [engine, room, playerIso, tgUser?.photoUrl, hud?.phase]);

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

    const globalVoice = new VoiceChatManager({
      sendSignal: (type, targetId, payload) => {
        mpRef.current?.sendGlobalVoiceSignal(type, targetId, payload);
      },
      sendSpeaking: (speaking) => {
        mpRef.current?.sendGlobalSpeaking(speaking);
      },
      onSpeakingChange: () => {
        // Server broadcasts authoritative global voice speaking state
      },
      onMicStateChange: (enabled, err) => {
        setGlobalMicEnabled(enabled);
        setGlobalMicError(err || null);
      },
    });
    globalVoiceRef.current = globalVoice;

    const mp = new MultiplayerClient({
      onStatus: (ok) => setWsConnected(ok),
      onRoomState: (nextRoom, id) => {
        setRoom(nextRoom);
        setSelfId(id);
        setWsError(null);
        if (nextRoom) {
          const me = nextRoom.players.find((p) => p.id === id);
          const remoteIsos = nextRoom.players
            .filter((p) => p.id !== id && p.iso !== me?.iso)
            .map((p) => p.iso);
          engine.setMultiplayerRoster(remoteIsos);
          engine.setSpeedLocked(Boolean(nextRoom.speedLocked));

          // CRITICAL: Never reset an active game when players join/leave/update profile!
          if (engine.phase === 'title' && nextRoom.status === 'lobby') {
            setMapId(nextRoom.mapId);
            engine.switchMapPreview(nextRoom.mapId, me?.iso || '860');
          }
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
        const remoteIsos = startedRoom.players
          .filter((p) => p.id !== id && p.iso !== me?.iso)
          .map((p) => p.iso);
        engine.setMultiplayerRoster(remoteIsos);
        engine.setSpeedLocked(Boolean(startedRoom.speedLocked));
        engine.onLocalAction = (action) => mp.sendAction(action);
        setMapId(startedRoom.mapId);
        void voice.syncPeers(id, startedRoom.players.map((p) => p.id));
        engine.startFromTitle(
          me?.iso || '860',
          startedRoom.difficulty,
          me?.name || initialPrefs.playerName || 'Commander',
          startedRoom.mapId,
          startedRoom.gameMode || 'classic',
          undefined,
          startedRoom.scenario || 'modern'
        );
      },
      onAction: (evt) => {
        engine.applyRemoteAction(evt.fromIso, evt.action);
      },
      onGlobalInit: (gid, msgs, peers) => {
        globalSelfIdRef.current = gid;
        setSelfGlobalId(gid);
        setGlobalMessages(msgs);
        setGlobalVoicePeers(peers);
      },
      onGlobalMessage: (message) => {
        setGlobalMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev.slice(-59), message];
        });
      },
      onGlobalVoicePeers: (peers) => {
        setGlobalVoicePeers(peers);
        if (globalVoiceJoinedRef.current && globalSelfIdRef.current) {
          void globalVoice.syncPeers(
            globalSelfIdRef.current,
            peers.map((p) => p.peerId)
          );
        }
      },
      onGlobalVoiceSignal: (signal) => {
        if (globalVoiceJoinedRef.current) {
          void globalVoice.handleSignal(signal);
        }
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
      onKicked: (reason) => {
        voice.dispose();
        setSpeakingIds(new Set());
        setMutedPeerIds(new Set());
        setRoom(null);
        engine.onLocalAction = null;
        engine.setMultiplayerRoster([]);
        engine.setSpeedLocked(false);
        setWsError(reason);
        engine.showToast(reason, '#fb7185', 3.5);
      },
    });
    mpRef.current = mp;
    // Connect immediately so Global Chat & live online voice peers load on the Main Menu
    mp.connect();

    return () => {
      engine.onLocalAction = null;
      voice.dispose();
      globalVoice.dispose();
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
  const prefs = useMemo(() => loadPrefs(), [prefsTick, hud?.phase]);
  const activeToolDef = hud?.activeTool ? BUILDING_DEFS.find((d) => d.id === hud.activeTool) : null;

  const equipShopItem = (item: ShopItem) => {
    const patch: Record<string, string> = {};
    if (item.category === 'frame') patch.avatarFrame = item.value;
    else if (item.category === 'title') patch.activeTitle = item.value;
    else if (item.category === 'badge') patch.activeChatBadge = item.value;
    else if (item.category === 'skin') patch.activeSkin = item.value;
    savePrefs(patch);
    setPrefsTick((n) => n + 1);
    if (room) {
      const updated = loadPrefs();
      mpRef.current?.updateProfile({
        avatarFrame: updated.avatarFrame,
        title: updated.activeTitle,
        chatBadge: updated.activeChatBadge,
      });
    }
    engine.showToast(
      lang === 'uz' ? `${item.emoji} ${item.label.uz} taqildi!` : `${item.emoji} Equipped ${item.label.en}!`,
      '#2dd4bf',
      2.2
    );
  };

  const handleBuyShopItem = (item: ShopItem) => {
    const cur = loadPrefs();
    const owned = cur.ownedShopItems || [];
    if (owned.includes(item.id)) {
      equipShopItem(item);
      return;
    }
    if ((cur.feruza ?? 0) < item.price) return;
    savePrefs({
      feruza: (cur.feruza ?? 0) - item.price,
      ownedShopItems: [...owned, item.id],
    });
    equipShopItem(item);
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#0a1652]">
      {/* Live Full-Viewport World Conquest Canvas */}
      <GameCanvas engine={engine} />

      {/* First-entry @FuizStudioGames subscription gate (auto-skipped if already subscribed) */}
      {!fuizSubscribed && (
        <ChannelSubscribeGate
          lang={lang}
          initData={tgLaunch.initData}
          inTelegram={tgLaunch.inTelegram}
          onChangeLang={handleToggleLang}
          onSubscribed={() => {
            savePrefs({ fuizSubscribed: true });
            setFuizSubscribed(true);
          }}
        />
      )}

      {/* Title Screen Overlay floating over live map */}
      {fuizSubscribed && hud?.phase === 'title' && (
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
          onCreateRoom={(iso, diff, name, nextMap, color, avatarId, avatarPhoto, avatarFrame) => {
            setWsError(null);
            savePrefs({ playerName: name, avatarId, avatarPhoto, avatarFrame });
            mpRef.current?.createRoom({
              name,
              iso,
              mapId: nextMap,
              difficulty: diff,
              color,
              avatarId,
              avatarPhoto,
              avatarFrame,
              title: prefs.activeTitle || '',
              chatBadge: prefs.activeChatBadge || '',
            });
          }}
          onJoinRoom={(code, iso, name, color, avatarId, avatarPhoto, avatarFrame) => {
            setWsError(null);
            savePrefs({ playerName: name, avatarId, avatarPhoto, avatarFrame });
            mpRef.current?.joinRoom({
              code,
              name,
              iso,
              color,
              avatarId,
              avatarPhoto,
              avatarFrame,
              title: prefs.activeTitle || '',
              chatBadge: prefs.activeChatBadge || '',
            });
          }}
          onLeaveRoom={() => {
            voiceRef.current?.dispose();
            setSpeakingIds(new Set());
            setMutedPeerIds(new Set());
            mpRef.current?.leaveRoom();
            engine.onLocalAction = null;
            engine.setMultiplayerRoster([]);
            engine.setSpeedLocked(false);
          }}
          onStartRoomMatch={() => mpRef.current?.startMatch()}
          onUpdateRoomProfile={(iso, name, color, avatarId, avatarPhoto, avatarFrame) => {
            mpRef.current?.updateProfile({
              iso,
              name,
              color,
              avatarId,
              avatarPhoto,
              avatarFrame,
              title: prefs.activeTitle || '',
              chatBadge: prefs.activeChatBadge || '',
            });
          }}
          onSetRoomMap={(nextMap, diff, gMode, scen) => {
            mpRef.current?.setMap(nextMap, diff, gMode, scen);
          }}
          onSaveProfile={(next) => {
            savePrefs({
              playerName: next.name,
              avatarId: next.avatarId,
              avatarPhoto: next.avatarPhoto,
              avatarFrame: next.avatarFrame,
            });
            setPrefsTick((n) => n + 1);
          }}
          onBuyShopItem={handleBuyShopItem}
          onEquipShopItem={equipShopItem}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenAdmin={() => setShowAdmin(true)}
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
          wsConnected={wsConnected}
          selfGlobalId={selfGlobalId}
          globalMessages={globalMessages}
          globalVoicePeers={globalVoicePeers}
          globalVoiceJoined={globalVoiceJoined}
          globalMicEnabled={globalMicEnabled}
          globalMicError={globalMicError}
          onSendGlobalText={(text) => {
            const p = loadPrefs();
            mpRef.current?.sendGlobalChat({
              text,
              name: p.playerName || 'Commander',
              iso: p.favoriteIso || '860',
              avatarId: p.avatarId || 'emperor',
              avatarPhoto: p.avatarPhoto || '',
              avatarFrame: p.avatarFrame || 'default',
              title: p.activeTitle || '',
              chatBadge: p.activeChatBadge || '',
            });
          }}
          onSendGlobalVoice={(audioDataUrl, durationSec) => {
            const p = loadPrefs();
            mpRef.current?.sendGlobalVoice({
              audioDataUrl,
              durationSec,
              name: p.playerName || 'Commander',
              iso: p.favoriteIso || '860',
              avatarId: p.avatarId || 'emperor',
              avatarPhoto: p.avatarPhoto || '',
              avatarFrame: p.avatarFrame || 'default',
              title: p.activeTitle || '',
              chatBadge: p.activeChatBadge || '',
            });
          }}
          onToggleGlobalVoice={() => {
            if (globalVoiceJoinedRef.current) {
              globalVoiceJoinedRef.current = false;
              setGlobalVoiceJoined(false);
              globalVoiceRef.current?.dispose();
              mpRef.current?.leaveGlobalVoice();
            } else {
              const p = loadPrefs();
              globalVoiceJoinedRef.current = true;
              setGlobalVoiceJoined(true);
              mpRef.current?.joinGlobalVoice({
                name: p.playerName || 'Commander',
                iso: p.favoriteIso || '860',
                avatarId: p.avatarId || 'emperor',
                avatarPhoto: p.avatarPhoto || '',
                avatarFrame: p.avatarFrame || 'default',
              });
            }
          }}
          onToggleGlobalMic={() => {
            if (!globalVoiceJoinedRef.current || !globalSelfIdRef.current) return;
            void globalVoiceRef.current?.toggleMic(
              globalSelfIdRef.current,
              globalVoicePeers.map((p) => p.peerId)
            );
          }}
          nightMode={Boolean(hud?.nightMode ?? engine.nightMode)}
          onToggleNightMode={() => {
            engine.toggleNightMode();
            savePrefs({ nightMode: engine.nightMode });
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

          {/* Clean Minimal Top-Left Control Bar — all extra tools neatly inside 1 menu */}
          <div className="fixed top-3 left-2.5 sm:left-3 z-30 flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => engine.togglePause()}
              className="hud-panel h-9 px-2 sm:px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-extrabold text-white hover:bg-white/15 transition-colors cursor-pointer"
              title={t.menu}
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.menu}</span>
            </button>

            <button
              type="button"
              onClick={() => engine.setSpeed(hud.speed === 1 ? 2 : 1)}
              className={`hud-panel h-9 px-2 sm:px-2.5 rounded-xl flex items-center gap-1 text-xs font-mono font-extrabold transition-colors cursor-pointer ${
                room?.speedLocked
                  ? 'text-rose-300 opacity-75 ring-1 ring-rose-400/50'
                  : hud.speed === 2
                    ? 'text-amber-300 ring-1 ring-amber-300/70'
                    : 'text-white hover:bg-white/15'
              }`}
              title={room?.speedLocked ? (lang === 'uz' ? '2x bloklangan' : '2x locked') : 'Speed'}
            >
              {room?.speedLocked ? <Lock className="w-3.5 h-3.5" /> : <FastForward className="w-3.5 h-3.5" />}
              {hud.speed}x
            </button>

            {/* Single Unified Boshqaruv / Imperiya Dropdown Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEmpireMenu((v) => !v)}
                className={`hud-panel h-9 px-2 sm:px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-black transition-colors cursor-pointer ${
                  showEmpireMenu || hud.autoGeneralOn || hud.planningMode
                    ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300'
                    : 'text-amber-200 hover:bg-white/15'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                {lang === 'uz' ? (
                  <>
                    <span className="hidden sm:inline">Boshqaruv</span>
                    <span className="sm:hidden">Menyu</span>
                  </>
                ) : (
                  <span>Menu</span>
                )}
                <ChevronDown className="w-3 h-3" />
              </button>

              {showEmpireMenu && (
                <div className="absolute left-0 top-11 z-40 hud-panel rounded-2xl p-2 w-[216px] flex flex-col gap-1 animate-pop-in shadow-2xl max-h-[75vh] overflow-y-auto">
                  {/* Quick Controls Grid */}
                  <div className="grid grid-cols-3 gap-1 pb-1.5 mb-1 border-b border-white/10">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[9px] font-bold text-slate-200 cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
                      {lang === 'uz' ? 'Ovoz' : 'SFX'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleLang(lang === 'uz' ? 'en' : 'uz')}
                      className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[9px] font-bold text-sky-200 cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                      {lang.toUpperCase()}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        engine.focusPlayer();
                        setShowEmpireMenu(false);
                      }}
                      className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[9px] font-bold text-amber-200 cursor-pointer"
                    >
                      <Crosshair className="w-4 h-4" />
                      {lang === 'uz' ? 'Mening yer' : 'Focus'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        engine.fitWorld();
                        setShowEmpireMenu(false);
                      }}
                      className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[9px] font-bold text-slate-200 cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                      {lang === 'uz' ? 'Butun' : 'Fit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !sound.isMusicEnabled();
                        sound.setMusicEnabled(next);
                        savePrefs({ musicEnabled: next });
                        if (next) sound.startMusic();
                        engine.emitHud(true);
                      }}
                      className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[9px] font-bold cursor-pointer ${
                        hud.musicEnabled !== false ? 'bg-teal-500/20 text-teal-200' : 'bg-white/5 text-slate-400'
                      }`}
                    >
                      <Music className="w-4 h-4" />
                      {lang === 'uz' ? 'Musiqa' : 'Music'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        engine.toggleNightMode();
                        savePrefs({ nightMode: engine.nightMode });
                      }}
                      className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[9px] font-bold cursor-pointer ${
                        hud.nightMode ? 'bg-indigo-500/35 text-amber-200' : 'bg-white/5 hover:bg-white/15 text-sky-200'
                      }`}
                    >
                      {hud.nightMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-300" />}
                      {hud.nightMode ? (lang === 'uz' ? 'Tun' : 'Night') : lang === 'uz' ? 'Kun' : 'Day'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (hud.planningMode) engine.executePlannedArrows();
                        else engine.togglePlanningMode();
                        setShowEmpireMenu(false);
                      }}
                      className={`col-span-3 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                        hud.planningMode ? 'bg-amber-400 text-[#1b1236]' : 'bg-white/5 hover:bg-white/15 text-amber-200'
                      }`}
                    >
                      {hud.planningMode ? <Play className="w-3.5 h-3.5 fill-current" /> : <PenTool className="w-3.5 h-3.5" />}
                      {hud.planningMode ? (lang === 'uz' ? 'Hujum rejasini boshlash' : 'Launch Plan') : (lang === 'uz' ? 'Hujum rejasi' : 'Attack Plan')}
                    </button>
                  </div>

                  {hud.arrowsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        engine.clearArrows();
                        setShowEmpireMenu(false);
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-300 hover:bg-white/10 cursor-pointer text-left"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {lang === 'uz' ? `Reja strelkalarini o'chirish (${hud.arrowsCount})` : `Clear arrows (${hud.arrowsCount})`}
                    </button>
                  )}

                  {room && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyRoomLink();
                        setShowEmpireMenu(false);
                      }}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold text-sky-200 bg-sky-500/15 hover:bg-sky-500/25 cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-300" />
                        {room.code} ({room.players.length})
                      </span>
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 opacity-80" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowFactory(true);
                      setShowEmpireMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-amber-300 hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Zavod / Ishlab chiqarish' : 'Factory Production'}
                  </button>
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

                  {hud.mode === 'sandbox' && (
                    <>
                      <div className="h-px bg-white/10 my-0.5" />
                      <button
                        type="button"
                        onClick={() => {
                          engine.toggleSandboxBrush();
                          setShowEmpireMenu(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-emerald-200 hover:bg-white/10 cursor-pointer text-left"
                      >
                        <Brush className="w-3.5 h-3.5" />
                        {t.sandboxBrush}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          engine.spawnSandboxRival();
                          setShowEmpireMenu(false);
                        }}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-200 hover:bg-white/10 cursor-pointer text-left"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.sandboxSpawnRival}
                      </button>
                    </>
                  )}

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

            {hud.sandboxBrush && hud.mode === 'sandbox' && (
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

            {hud.satelliteTimer > 0 && (
              <div className="hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-mono font-black text-cyan-200 ring-1 ring-cyan-300/60">
                🛰 {Math.ceil(hud.satelliteTimer)}s
              </div>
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
            onSendTreaty={(id, kind) => engine.sendTreaty(id, kind)}
            onClose={() => {
              engine.selectedNationId = 0;
              engine.emitHud(true);
            }}
          />

          {/* A5 Hover Attack Win-Chance Preview */}
          {hud.hoverPreview && !hud.activeTool && !hud.toast && (
            <div className="fixed top-[98px] lg:top-[56px] left-1/2 -translate-x-1/2 z-20 pointer-events-none hidden sm:flex">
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
            <div className="fixed top-[98px] lg:top-[56px] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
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

          {/* Left News Feed (hidden on narrow mobile screens while NationInspector is open) */}
          <div className={hud.selectedNation ? 'hidden sm:block' : ''}>
            <NewsFeed items={hud.news} lang={lang} />
          </div>

          {/* Quick Emotes & Countryball Speech Chat */}
          <EmoteChatBar lang={lang} onSend={(text) => engine.sendEmote(text)} />

          {/* Top Resource & Arsenal Bar (Population, Gold, Oil, Iron, Stockpile) */}
          {hud.phase === 'playing' && (
            <TopResourceBar
              hud={hud}
              lang={lang}
              onOpenFactory={() => setShowFactory(true)}
            />
          )}

          {/* Bottom Building & Weapon Dock */}
          <ActionDock
            hud={hud}
            lang={lang}
            onSelectTool={(tool) => engine.setActiveTool(tool)}
            onOpenFactory={() => setShowFactory(true)}
          />

          {showFactory && (
            <FactoryProductionModal
              hud={hud}
              lang={lang}
              onQueue={(unit) => engine.queueUnitProduction(unit)}
              onCancelJob={(idx) => engine.cancelProductionJob(idx)}
              onSetAutoFocus={(focus) => engine.setFactoryAutoFocus(focus)}
              onClose={() => setShowFactory(false)}
            />
          )}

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

          {/* Spectator Mode Banner (M6) */}
          {hud.phase === 'spectating' && (
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
              <div className="hud-panel px-3.5 py-2 rounded-xl flex items-center gap-3 border border-indigo-400/45 shadow-xl">
                <Eye className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="text-xs sm:text-sm font-black text-white">
                  {lang === 'uz' ? 'Kuzatuvchi (Spectator) rejimi' : 'Spectator Mode'}
                </span>
                <button
                  type="button"
                  onClick={handleChangeCountry}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/30 hover:bg-rose-500/50 text-rose-100 text-xs font-extrabold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Chiqish' : 'Exit'}
                </button>
              </div>
            </div>
          )}

          {/* Pause / Victory / Defeat Modal */}
          <EndModal
            hud={hud}
            lang={lang}
            availableNations={hud.phase === 'defeat' ? engine.getAvailableAiNations() : []}
            onResume={() => engine.togglePause()}
            onRestart={handleRestart}
            onChangeCountry={handleChangeCountry}
            onOpenReplay={() => setShowReplay(true)}
            onTakeOverNation={(id) => {
              const ok = engine.takeOverNation(id);
              if (ok) {
                const nextNat = engine.getNationById(id);
                if (nextNat && room) {
                  const saved = loadPrefs();
                  mpRef.current?.updateProfile({
                    iso: nextNat.iso,
                    name: saved.playerName || engine.playerName,
                    color: nextNat.color,
                    avatarId: saved.avatarId,
                    avatarPhoto: saved.avatarPhoto,
                    avatarFrame: saved.avatarFrame,
                  });
                }
              }
            }}
            onSpectate={() => engine.enterSpectatorMode()}
            onShareResult={() => {
              const p = hud.player;
              const nat = p ? engine.getNationById(p.id) : null;
              const cName = nat ? (lang === 'uz' ? nat.nameUz : nat.name) : p?.iso || 'Worldball';
              const shared = shareMatchResultInTelegram({
                won: hud.phase === 'victory',
                countryName: cName,
                rank: p?.rank ?? 1,
                peakPct: p?.peakPct ?? 0,
                botUsername: tgStatus.botUsername,
                lang,
              });
              if (!shared) {
                const text =
                  lang === 'uz'
                    ? `Worldball Conquest'da ${cName} bilan #${p?.rank ?? 1}-o'rin (${(p?.peakPct ?? 0).toFixed(1)}%)!`
                    : `Worldball Conquest: #${p?.rank ?? 1} as ${cName} (${(p?.peakPct ?? 0).toFixed(1)}%)!`;
                void navigator.clipboard?.writeText(`${text} ${window.location.origin}`).catch(() => {});
                engine.showToast(lang === 'uz' ? 'Natija nusxalandi!' : 'Result copied!', '#38bdf8', 2);
              }
            }}
          />
        </>
      )}

      {showLeaderboard && (
        <GlobalLeaderboardModal lang={lang} onClose={() => setShowLeaderboard(false)} />
      )}

      {showAdmin && <AdminPanelModal lang={lang} onClose={() => setShowAdmin(false)} />}
    </div>
  );
}
