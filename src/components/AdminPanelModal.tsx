import { useCallback, useEffect, useState } from 'react';
import {
  FastForward,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { Lang } from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';

interface AdminPlayer {
  id: string;
  name: string;
  iso: string;
  avatarId: string;
  avatarFrame: string;
  connected: boolean;
}

interface AdminRoom {
  code: string;
  status: string;
  mapId: string;
  speedLocked: boolean;
  players: AdminPlayer[];
}

interface AdminPanelModalProps {
  lang: Lang;
  onClose: () => void;
}

export function AdminPanelModal({ lang, onClose }: AdminPanelModalProps) {
  // Keep admin Bearer token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string>('');
  const [canClaim, setCanClaim] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [globalSpeedLock, setGlobalSpeedLock] = useState(false);
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [actionMsg, setActionMsg] = useState('');

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/admin/status');
      if (!res.ok) throw new Error('status failed');
      const data = (await res.json()) as {
        configured?: boolean;
        canClaim?: boolean;
        globalSpeedLock?: boolean;
      };
      setCanClaim(Boolean(data.canClaim));
      setGlobalSpeedLock(Boolean(data.globalSpeedLock));
    } catch {
      setAuthError(lang === 'uz' ? 'Server bilan aloqa yo‘q' : 'Server unreachable');
    } finally {
      setStatusLoading(false);
    }
  }, [lang]);

  const fetchRooms = useCallback(
    async (bearer: string) => {
      if (!bearer) return;
      try {
        const res = await fetch('/api/admin/rooms', {
          headers: { Authorization: `Bearer ${bearer}` },
        });
        if (res.status === 401 || res.status === 403) {
          setToken('');
          setAuthError(lang === 'uz' ? 'Sessiya tugadi, qayta kiring' : 'Session expired, please sign in again');
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { globalSpeedLock?: boolean; rooms?: AdminRoom[] };
        setGlobalSpeedLock(Boolean(data.globalSpeedLock));
        setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      } catch {
        // ignore transient refresh failure
      }
    },
    [lang]
  );

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!token) return;
    void fetchRooms(token);
    const id = window.setInterval(() => void fetchRooms(token), 4000);
    return () => window.clearInterval(id);
  }, [token, fetchRooms]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (canClaim && passcode !== confirmPasscode) {
      setAuthError(lang === 'uz' ? 'Parollar mos emas' : 'Passcodes do not match');
      return;
    }
    if (canClaim && passcode.length < 6) {
      setAuthError(lang === 'uz' ? 'Kamida 6 ta belgi kiriting' : 'Use at least 6 characters');
      return;
    }
    setBusy(true);
    try {
      const endpoint = canClaim ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(
          lang === 'uz'
            ? canClaim
              ? "Admin parolini o'rnatib bo'lmadi"
              : "Parol noto'g'ri"
            : data.error || 'Authentication failed'
        );
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      setCanClaim(false);
      setToken(data.token);
    } catch {
      setAuthError(lang === 'uz' ? "Tarmoq xatosi" : 'Network error');
    } finally {
      setBusy(false);
    }
  };

  const flashMsg = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(''), 2200);
  };

  const toggleSpeedLock = async (locked: boolean, roomCode?: string) => {
    if (!token) return;
    const res = await fetch('/api/admin/speed-lock', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ locked, roomCode }),
    });
    if (res.ok) {
      flashMsg(
        roomCode
          ? locked
            ? `${roomCode}: 2x bloklandi`
            : `${roomCode}: 2x ochildi`
          : locked
            ? lang === 'uz'
              ? 'Hamma xonalarda 2x bloklandi'
              : '2x speed locked globally'
            : lang === 'uz'
              ? 'Hamma xonalarda 2x ochildi'
              : '2x speed unlocked globally'
      );
      void fetchRooms(token);
    }
  };

  const handleKick = async (roomCode: string, playerId: string, playerName: string) => {
    if (!token) return;
    const res = await fetch('/api/admin/kick', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ roomCode, playerId }),
    });
    if (res.ok) {
      flashMsg(`${playerName} ${lang === 'uz' ? 'chiqarildi' : 'kicked'}`);
      void fetchRooms(token);
    }
  };

  const handleCloseRoom = async (roomCode: string) => {
    if (!token) return;
    const res = await fetch('/api/admin/close-room', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ roomCode }),
    });
    if (res.ok) {
      flashMsg(`${roomCode} ${lang === 'uz' ? 'yopildi' : 'closed'}`);
      void fetchRooms(token);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[500px] hud-panel rounded-2xl p-4 sm:p-5 animate-pop-in max-h-[90vh] flex flex-col relative">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-rose-400/25">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-400" />
            <h2 className="text-lg font-black text-white">
              {lang === 'uz' ? 'Admin Panel' : 'Admin Panel'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {token && (
              <>
                <button
                  type="button"
                  onClick={() => void fetchRooms(token)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sky-200 cursor-pointer"
                  title={lang === 'uz' ? 'Yangilash' : 'Refresh'}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setToken('')}
                  className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer"
                  title={lang === 'uz' ? 'Chiqish' : 'Log out'}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {statusLoading ? (
          <div className="py-10 text-center text-sm font-bold text-slate-300">
            {lang === 'uz' ? 'Yuklanmoqda...' : 'Loading...'}
          </div>
        ) : !token ? (
          <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
            <div className="p-3 rounded-xl bg-[#131032]/90 border border-indigo-400/25 text-xs text-sky-100">
              {canClaim
                ? lang === 'uz'
                  ? "Serverda ADMIN_PASSCODE hali o'rnatilmagan. Bir martalik admin parolini shu yerda yarating yoki Render → Environment bo'limiga ADMIN_PASSCODE qo'shing."
                  : 'ADMIN_PASSCODE is not set yet. Claim a one-time admin passcode below, or configure ADMIN_PASSCODE in your server environment.'
                : lang === 'uz'
                  ? "Davom etish uchun admin parolini kiriting."
                  : 'Enter the admin passcode to manage active rooms.'}
            </div>

            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={
                canClaim
                  ? lang === 'uz'
                    ? 'Yangi admin parol (6+ belgi)'
                    : 'New admin passcode (6+ chars)'
                  : lang === 'uz'
                    ? 'Admin parol'
                    : 'Admin passcode'
              }
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#211c4f] border border-indigo-400/35 text-sm font-bold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400"
            />

            {canClaim && (
              <input
                type="password"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder={lang === 'uz' ? 'Parolni tasdiqlang' : 'Confirm passcode'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#211c4f] border border-indigo-400/35 text-sm font-bold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
            )}

            {authError && <div className="text-xs font-bold text-rose-300">{authError}</div>}

            <button
              type="submit"
              disabled={busy || !passcode}
              className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:bg-slate-700 disabled:text-slate-400 text-white font-black text-sm cursor-pointer disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {canClaim
                ? lang === 'uz'
                  ? 'Admin parolini o‘rnatish'
                  : 'Claim Admin Access'
                : lang === 'uz'
                  ? 'Kirish'
                  : 'Sign In'}
            </button>
          </form>
        ) : (
          <div className="mt-3 flex-1 overflow-y-auto space-y-3 pr-0.5">
            {actionMsg && (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 text-center">
                {actionMsg}
              </div>
            )}

            {/* Global 2x Speed Lock Control */}
            <div className="p-3 rounded-xl bg-[#131032]/90 border border-indigo-400/25 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black text-white flex items-center gap-1.5">
                  <FastForward className="w-4 h-4 text-amber-300" />
                  {lang === 'uz' ? 'Global 2x tezlik' : 'Global 2x Speed'}
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  {globalSpeedLock
                    ? lang === 'uz'
                      ? 'Bloklangan — hech kim 2x qila olmaydi'
                      : 'Locked — players are limited to 1x'
                    : lang === 'uz'
                      ? 'Ochiq — o‘yinchilar 2x yoqa oladi'
                      : 'Unlocked — players can toggle 2x'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void toggleSpeedLock(!globalSpeedLock)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer shrink-0 flex items-center gap-1.5 transition-colors ${
                  globalSpeedLock
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-white'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                {globalSpeedLock ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {globalSpeedLock
                  ? lang === 'uz'
                    ? 'Ochish'
                    : 'Unlock'
                  : lang === 'uz'
                    ? '2x Bloklash'
                    : 'Lock 2x'}
              </button>
            </div>

            {/* Active Rooms List */}
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-200 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              {lang === 'uz' ? `Faol xonalar (${rooms.length})` : `Active Rooms (${rooms.length})`}
            </div>

            {rooms.length === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-slate-400 bg-[#131032]/60 rounded-xl border border-indigo-400/15">
                {lang === 'uz' ? "Hozircha faol xona yo'q" : 'No active rooms right now'}
              </div>
            ) : (
              rooms.map((r) => (
                <div
                  key={r.code}
                  className="p-3 rounded-xl bg-[#131032]/90 border border-indigo-400/25 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-black text-amber-300 text-sm">{r.code}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-bold uppercase text-sky-200">
                        {r.status}
                      </span>
                      <span className="text-[10px] text-slate-400 uppercase">{r.mapId}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleSpeedLock(!r.speedLocked, r.code)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer flex items-center gap-1 ${
                          r.speedLocked
                            ? 'bg-amber-400/25 text-amber-200 border border-amber-400/40'
                            : 'bg-white/10 hover:bg-white/20 text-slate-200'
                        }`}
                        title={lang === 'uz' ? '2x tezlikni bloklash/ochish' : 'Toggle 2x lock'}
                      >
                        {r.speedLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        2x
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCloseRoom(r.code)}
                        className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 cursor-pointer"
                        title={lang === 'uz' ? 'Xonani yopish' : 'Close room'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    {r.players.map((pl) => (
                      <div
                        key={pl.id}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#1c1747]/90 border border-indigo-400/15"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PlayerAvatar avatarId={pl.avatarId} avatarFrame={pl.avatarFrame} size={26} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {pl.name}{' '}
                              {!pl.connected && (
                                <span className="text-[9px] text-rose-300">(off)</span>
                              )}
                            </div>
                            <div className="text-[9px] font-mono text-slate-400">ISO: {pl.iso}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleKick(r.code, pl.id, pl.name)}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/45 text-rose-200 text-[10px] font-extrabold cursor-pointer shrink-0"
                        >
                          <UserX className="w-3 h-3" />
                          Kick
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
