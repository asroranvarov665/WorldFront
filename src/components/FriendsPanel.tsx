import { useMemo, useState } from 'react';
import { Check, Copy, Search, Trash2, UserCheck, UserPlus, Users, X } from 'lucide-react';
import { Lang } from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';

export interface FriendEntry {
  id: string;
  name: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  addedAt: number;
}

export interface FriendRequestEntry {
  id: string;
  name: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  sentAt: number;
}

export interface OnlinePeerSuggestion {
  id: string;
  name: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  source: 'room' | 'chat';
}

interface FriendsStore {
  myCode: string;
  friends: FriendEntry[];
  incoming: FriendRequestEntry[];
  outgoing: string[];
}

const FRIENDS_STORAGE_KEY = 'worldball_friends_v1';

function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'WF-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function loadFriendsStore(): FriendsStore {
  try {
    const raw = localStorage.getItem(FRIENDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FriendsStore>;
      if (parsed.myCode) {
        return {
          myCode: String(parsed.myCode).slice(0, 12),
          friends: Array.isArray(parsed.friends) ? parsed.friends : [],
          incoming: Array.isArray(parsed.incoming) ? parsed.incoming : [],
          outgoing: Array.isArray(parsed.outgoing) ? parsed.outgoing : [],
        };
      }
    }
  } catch {
    // ignore storage read errors
  }
  const fresh: FriendsStore = {
    myCode: generateFriendCode(),
    friends: [],
    incoming: [],
    outgoing: [],
  };
  saveFriendsStore(fresh);
  return fresh;
}

function saveFriendsStore(store: FriendsStore): void {
  try {
    localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

interface FriendsPanelProps {
  lang: Lang;
  selfName: string;
  onlinePeers: OnlinePeerSuggestion[];
  onCountChange?: (pendingCount: number) => void;
}

export function FriendsPanel({ lang, selfName, onlinePeers, onCountChange }: FriendsPanelProps) {
  const [store, setStore] = useState<FriendsStore>(() => loadFriendsStore());
  const [inputCode, setInputCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const commit = (next: FriendsStore) => {
    setStore(next);
    saveFriendsStore(next);
    onCountChange?.(next.incoming.length);
  };

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2200);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(store.myCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleAddByCode = () => {
    const val = inputCode.trim();
    if (val.length < 2) return;
    const upper = val.toUpperCase();
    if (upper === store.myCode) {
      flash(lang === 'uz' ? 'Bu sizning o‘zingizning ID kodingiz!' : 'That is your own ID code!');
      return;
    }
    const already = store.friends.some(
      (f) => f.id.toUpperCase() === upper || f.name.toLowerCase() === val.toLowerCase()
    );
    if (already) {
      flash(lang === 'uz' ? 'Bu o‘yinchi allaqachon do‘stingiz.' : 'Already in your friends list.');
      return;
    }
    const matched = onlinePeers.find(
      (p) => p.id.toUpperCase() === upper || p.name.toLowerCase() === val.toLowerCase()
    );
    const nextFriend: FriendEntry = {
      id: matched?.id || upper.slice(0, 16),
      name: matched?.name || val.slice(0, 18),
      avatarId: matched?.avatarId || 'emperor',
      avatarPhoto: matched?.avatarPhoto || '',
      avatarFrame: matched?.avatarFrame || 'default',
      addedAt: Date.now(),
    };
    commit({
      ...store,
      friends: [nextFriend, ...store.friends],
      outgoing: store.outgoing.filter((x) => x !== upper),
    });
    setInputCode('');
    flash(
      lang === 'uz'
        ? `${nextFriend.name} do‘stlar ro‘yxatiga qo‘shildi!`
        : `${nextFriend.name} added to friends!`
    );
  };

  const handleAcceptRequest = (req: FriendRequestEntry) => {
    const exists = store.friends.some((f) => f.id === req.id);
    const nextFriends = exists
      ? store.friends
      : [
          {
            id: req.id,
            name: req.name,
            avatarId: req.avatarId,
            avatarPhoto: req.avatarPhoto,
            avatarFrame: req.avatarFrame,
            addedAt: Date.now(),
          },
          ...store.friends,
        ];
    commit({
      ...store,
      friends: nextFriends,
      incoming: store.incoming.filter((r) => r.id !== req.id),
    });
    flash(lang === 'uz' ? `${req.name} qabul qilindi!` : `${req.name} accepted!`);
  };

  const handleDeclineRequest = (id: string) => {
    commit({
      ...store,
      incoming: store.incoming.filter((r) => r.id !== id),
    });
  };

  const handleRemoveFriend = (id: string) => {
    commit({
      ...store,
      friends: store.friends.filter((f) => f.id !== id),
    });
  };

  const handleAddSuggestion = (peer: OnlinePeerSuggestion) => {
    if (store.friends.some((f) => f.id === peer.id || f.name.toLowerCase() === peer.name.toLowerCase())) {
      return;
    }
    commit({
      ...store,
      friends: [
        {
          id: peer.id,
          name: peer.name,
          avatarId: peer.avatarId,
          avatarPhoto: peer.avatarPhoto,
          avatarFrame: peer.avatarFrame,
          addedAt: Date.now(),
        },
        ...store.friends,
      ],
    });
    flash(lang === 'uz' ? `${peer.name} qo‘shildi!` : `${peer.name} added!`);
  };

  const suggestions = useMemo(() => {
    const friendNames = new Set(store.friends.map((f) => f.name.toLowerCase()));
    const selfLower = selfName.trim().toLowerCase();
    return onlinePeers
      .filter((p) => {
        const low = p.name.trim().toLowerCase();
        return low && low !== selfLower && !friendNames.has(low);
      })
      .slice(0, 6);
  }, [onlinePeers, store.friends, selfName]);

  return (
    <div className="rounded-xl bg-[#0e0b27]/95 border border-indigo-400/25 p-3 space-y-3">
      {/* My Friend ID */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#18143e] border border-sky-400/25">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
            {lang === 'uz' ? 'Mening do‘stlik ID kodim' : 'My Friend ID'}
          </div>
          <div className="font-mono text-sm font-black tracking-wider text-amber-300">
            {store.myCode}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyCode()}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 text-[11px] font-extrabold cursor-pointer transition-colors shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? (lang === 'uz' ? 'Nusxalandi' : 'Copied') : lang === 'uz' ? 'Nusxa' : 'Copy'}
        </button>
      </div>

      {/* Add Friend by ID / Name */}
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            maxLength={18}
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddByCode();
            }}
            placeholder={lang === 'uz' ? 'Ism yoki ID (WF-XXXX)' : 'Name or ID (WF-XXXX)'}
            className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-[#1a1542] border border-indigo-400/30 text-xs font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-400"
          />
        </div>
        <button
          type="button"
          disabled={inputCode.trim().length < 2}
          onClick={handleAddByCode}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-slate-700 disabled:text-slate-400 text-[#071824] text-xs font-black cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          {lang === 'uz' ? 'Qo‘shish' : 'Add'}
        </button>
      </div>

      {notice && (
        <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
          {notice}
        </div>
      )}

      {/* Incoming Friend Requests */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
          <span className="flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Do‘stlik so‘rovlari' : 'Friend requests'}
          </span>
          <span className="font-mono">{store.incoming.length}</span>
        </div>

        {store.incoming.length === 0 ? (
          <div className="px-2.5 py-2 rounded-lg bg-white/5 text-[11px] text-slate-400 text-center">
            {lang === 'uz' ? 'Hozircha yangi so‘rov yo‘q.' : 'No incoming requests yet.'}
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[110px] overflow-y-auto">
            {store.incoming.map((req) => (
              <div
                key={req.id}
                className="flex items-center gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-400/30"
              >
                <PlayerAvatar
                  avatarId={req.avatarId}
                  avatarPhoto={req.avatarPhoto}
                  avatarFrame={req.avatarFrame}
                  size={30}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-white truncate">{req.name}</div>
                  <div className="text-[10px] font-mono text-amber-200/80">{req.id}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAcceptRequest(req)}
                  className="px-2 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#052e16] text-[10px] font-black cursor-pointer flex items-center gap-0.5"
                >
                  <Check className="w-3 h-3" />
                  {lang === 'uz' ? 'Qabul' : 'Accept'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeclineRequest(req.id)}
                  className="p-1 rounded-md bg-rose-500/25 hover:bg-rose-500/40 text-rose-200 cursor-pointer"
                  aria-label="Decline"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real players seen in room/global chat */}
      {suggestions.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
            {lang === 'uz' ? 'Xona va chatdagi o‘yinchilar' : 'Players online'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[110px] overflow-y-auto">
            {suggestions.map((peer) => (
              <div
                key={peer.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#17133b] border border-indigo-400/20"
              >
                <PlayerAvatar
                  avatarId={peer.avatarId}
                  avatarPhoto={peer.avatarPhoto}
                  avatarFrame={peer.avatarFrame}
                  size={28}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-white truncate">{peer.name}</div>
                  <div className="text-[9px] text-slate-400">
                    {peer.source === 'room'
                      ? lang === 'uz'
                        ? 'Xonada'
                        : 'In room'
                      : lang === 'uz'
                        ? 'Global chat'
                        : 'Global chat'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddSuggestion(peer)}
                  className="p-1.5 rounded-md bg-teal-500/25 hover:bg-teal-500/40 text-teal-200 cursor-pointer"
                  title={lang === 'uz' ? 'Do‘st qo‘shish' : 'Add friend'}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Friends List */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-teal-300" />
            {lang === 'uz' ? 'Do‘stlarim' : 'My friends'}
          </span>
          <span className="font-mono">{store.friends.length}</span>
        </div>

        {store.friends.length === 0 ? (
          <div className="px-2.5 py-3 rounded-lg bg-white/5 text-[11px] text-slate-400 text-center">
            {lang === 'uz'
              ? 'Hali do‘stlar yo‘q. Yuqorida ism yoki ID kiriting!'
              : 'No friends yet. Add someone by name or ID above!'}
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
            {store.friends.map((fr) => {
              const isOnline = onlinePeers.some(
                (p) => p.name.toLowerCase() === fr.name.toLowerCase()
              );
              return (
                <div
                  key={fr.id}
                  className="flex items-center gap-2 p-2 rounded-lg bg-[#18143e] border border-indigo-400/20"
                >
                  <div className="relative shrink-0">
                    <PlayerAvatar
                      avatarId={fr.avatarId}
                      avatarPhoto={fr.avatarPhoto}
                      avatarFrame={fr.avatarFrame}
                      size={32}
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#18143e] ${
                        isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-white truncate">{fr.name}</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {isOnline ? (lang === 'uz' ? 'Onlayn' : 'Online') : fr.id}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFriend(fr.id)}
                    className="p-1.5 rounded-md bg-white/5 hover:bg-rose-500/25 text-slate-400 hover:text-rose-200 cursor-pointer"
                    title={lang === 'uz' ? 'O‘chirish' : 'Remove'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
