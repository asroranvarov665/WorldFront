import { useRef, useState } from 'react';
import { Award, Camera, Check, Lock, Trash2, User, X } from 'lucide-react';
import {
  AVATAR_FRAMES,
  CUSTOM_AVATARS,
  compressPhotoFileToDataUrl,
  getLevelInfo,
} from '../game/avatars';
import { Lang } from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';

interface ProfileModalProps {
  lang: Lang;
  name: string;
  avatarId: string;
  avatarPhoto: string;
  avatarFrame: string;
  wins: number;
  xp: number;
  feruza?: number;
  ownedShopItems?: string[];
  activeTitle?: string;
  onSave: (next: { name: string; avatarId: string; avatarPhoto: string; avatarFrame: string }) => void;
  onClose: () => void;
}

export function ProfileModal({
  lang,
  name: initialName,
  avatarId: initialAvatarId,
  avatarPhoto: initialPhoto,
  avatarFrame: initialFrame,
  wins,
  xp,
  feruza = 0,
  ownedShopItems = [],
  activeTitle = '',
  onSave,
  onClose,
}: ProfileModalProps) {
  const [name, setName] = useState(initialName || 'Commander');
  const [avatarId, setAvatarId] = useState(initialAvatarId || 'emperor');
  const [avatarPhoto, setAvatarPhoto] = useState(initialPhoto || '');
  const [avatarFrame, setAvatarFrame] = useState(initialFrame || 'default');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const lvl = getLevelInfo(xp, lang);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressPhotoFileToDataUrl(file);
      setAvatarPhoto(compressed);
    } catch {
      setError(lang === 'uz' ? "Rasmni yuklab bo'lmadi" : 'Could not load image');
    }
    e.target.value = '';
  };

  const handleConfirm = () => {
    const cleanName = name.trim().slice(0, 16) || 'Commander';
    onSave({ name: cleanName, avatarId, avatarPhoto, avatarFrame });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[450px] hud-panel rounded-2xl p-4 sm:p-5 animate-pop-in max-h-[92vh] overflow-y-auto relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 text-lg font-black text-white">
          <User className="w-5 h-5 text-amber-300" />
          {lang === 'uz' ? 'Profil sozlamalari' : 'Player Profile'}
        </div>

        {/* Live preview + Nickname + Photo upload */}
        <div className="mt-3 flex items-center gap-3 p-3 rounded-xl bg-[#120e30]/90 border border-indigo-400/25">
          <PlayerAvatar avatarId={avatarId} avatarPhoto={avatarPhoto} avatarFrame={avatarFrame} size={64} />
          <div className="flex-1 min-w-0 space-y-2">
            <input
              type="text"
              maxLength={16}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === 'uz' ? 'Nikneym yozing' : 'Enter nickname'}
              className="w-full px-3 py-1.5 rounded-lg bg-[#211c4f] border border-indigo-400/35 text-sm font-extrabold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 text-[11px] font-bold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Rasm yuklash' : 'Upload photo'}
              </button>
              {avatarPhoto && (
                <button
                  type="button"
                  onClick={() => setAvatarPhoto('')}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-200 text-[11px] font-bold cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  {lang === 'uz' ? "O'chirish" : 'Remove'}
                </button>
              )}
            </div>
            {error && <div className="text-[11px] font-bold text-rose-300">{error}</div>}
          </div>
        </div>

        {/* XP Level & Rank Progress (T1) */}
        <div className="mt-2.5 p-2.5 rounded-xl bg-[#15113a]/90 border border-amber-400/25">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="flex items-center gap-1 text-amber-300">
              <Award className="w-3.5 h-3.5" />
              Lv.{lvl.level} — {activeTitle || lvl.rank}
            </span>
            <span className="font-mono text-teal-300">
              💎 {feruza} · {wins} {lang === 'uz' ? "g'alaba" : 'wins'}
            </span>
          </div>
          <div className="h-1.5 mt-1.5 bg-slate-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
              style={{ width: `${lvl.progressPct}%` }}
            />
          </div>
        </div>

        {/* Unlockable Avatar Frames (T2) */}
        <div className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-sky-200">
          {lang === 'uz' ? 'Avatar ramkalari (g‘alaba bilan ochiladi)' : 'Avatar Frames (unlock via wins)'}
        </div>
        <div className="mt-1.5 grid grid-cols-5 gap-1.5">
          {AVATAR_FRAMES.map((fr) => {
            const ownedInShop = Boolean(fr.shopItemId && ownedShopItems.includes(fr.shopItemId));
            const unlocked = wins >= fr.minWins || ownedInShop;
            const active = avatarFrame === fr.id;
            return (
              <button
                key={fr.id}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && setAvatarFrame(fr.id)}
                className={`relative flex flex-col items-center p-1.5 rounded-xl border transition-all ${
                  !unlocked
                    ? 'bg-slate-900/60 border-slate-700/60 opacity-50 cursor-not-allowed'
                    : active
                      ? 'bg-sky-500/25 border-sky-300 ring-1 ring-sky-300 cursor-pointer'
                      : 'bg-[#1a1542]/80 border-indigo-400/20 hover:bg-[#2a2361] cursor-pointer'
                }`}
              >
                <PlayerAvatar avatarId={avatarId} avatarPhoto={avatarPhoto} avatarFrame={fr.id} size={30} />
                <span className="mt-1 text-[9px] font-bold text-slate-200 truncate max-w-full">
                  {fr.label[lang]}
                </span>
                {!unlocked && (
                  <span className="text-[8px] font-mono text-amber-300 flex items-center gap-0.5">
                    <Lock className="w-2 h-2" />
                    {fr.minWins >= 999 ? '💎' : fr.minWins}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 20 Custom Avatars Grid */}
        <div className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
          {lang === 'uz' ? '20 ta maxsus avatar' : '20 Custom Avatars'}
        </div>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {CUSTOM_AVATARS.map((av) => {
            const active = !avatarPhoto && avatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  setAvatarId(av.id);
                  setAvatarPhoto('');
                }}
                title={av.label[lang]}
                className={`flex flex-col items-center p-1.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-400/25 border-amber-300 ring-2 ring-amber-300/70 scale-105'
                    : 'bg-[#1a1542]/80 border-indigo-400/20 hover:bg-[#2a2361]'
                }`}
              >
                <PlayerAvatar avatarId={av.id} size={36} />
                <span className="mt-1 text-[9px] font-bold text-slate-200 truncate max-w-full">
                  {av.label[lang]}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          className="mt-4 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#1b1236] font-black text-sm shadow-[0_3px_0_#92400e] cursor-pointer"
        >
          <Check className="w-4 h-4" />
          {lang === 'uz' ? 'Saqlash' : 'Save Profile'}
        </button>
      </div>
    </div>
  );
}
