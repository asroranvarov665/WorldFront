import { useState } from 'react';
import {
  Coins,
  Crosshair,
  Crown,
  Flame,
  Handshake,
  Megaphone,
  ScrollText,
  ShieldAlert,
  ShieldHalf,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { HudSnapshot, Lang, UI_TEXT, formatShort } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface NationInspectorProps {
  hud: HudSnapshot;
  lang: Lang;
  onAttack: (id: number) => void;
  onAlly: (id: number) => void;
  onMissile: (id: number) => void;
  onSendTroops: (id: number) => void;
  onSendGold: (id: number) => void;
  onJointAttack: (id: number) => void;
  onTruce: (id: number) => void;
  onTradePact: (id: number) => void;
  onPropaganda: (id: number) => void;
  onVassal: (id: number) => void;
  onUltimatum: (id: number) => void;
  onSendTreaty?: (id: number, kind: 'peace' | 'pact' | 'break_pact' | 'war') => void;
  onClose: () => void;
}

export function NationInspector({
  hud,
  lang,
  onAttack,
  onAlly,
  onMissile,
  onSendTroops,
  onSendGold,
  onJointAttack,
  onTruce,
  onTradePact,
  onPropaganda,
  onVassal,
  onUltimatum,
  onSendTreaty,
  onClose,
}: NationInspectorProps) {
  const [tab, setTab] = useState<'war' | 'diplo'>('war');
  const s = hud.selectedNation;
  if (!s) return null;
  const t = UI_TEXT[lang];
  const missileCost = hud.buildingCosts.missile;
  const playerGold = hud.player?.gold ?? 0;
  const canMissile = playerGold >= missileCost;
  const canSendGold = playerGold >= 5000;
  const canPropaganda = playerGold >= 8500;

  return (
    <div className="fixed left-2.5 sm:left-3 top-[96px] lg:top-[58px] z-30 hud-panel rounded-2xl p-2.5 w-[248px] sm:w-[266px] animate-pop-in pointer-events-auto shadow-2xl border border-indigo-400/35">
      {/* Clean Header — never covered by TopResourceBar */}
      <div className="flex items-center gap-2">
        <div className="relative shrink-0">
          <img
            src={s.leaderPortrait}
            alt={s.leaderName}
            className="w-9 h-9 rounded-lg object-cover border border-amber-300/60"
          />
          <div className="absolute -bottom-1 -right-1">
            <FlagBallIcon iso={s.iso} size={16} />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-black text-white truncate">
            {lang === 'uz' ? s.nameUz : s.name}
          </div>
          <div className="text-[10px] font-mono text-slate-300 tabular-nums">
            #{s.rank} · {s.worldPct.toFixed(1)}% · {formatShort(s.troops)}
            {s.isAlly && (
              <span className="ml-1 text-emerald-300 font-bold">· {lang === 'uz' ? 'Ittifoq' : 'Ally'}</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Compact 2-Tab Switcher (keeps panel short & crystal clear!) */}
      <div className="mt-2 grid grid-cols-2 gap-1 bg-[#120e30]/90 p-0.5 rounded-lg border border-white/10">
        <button
          type="button"
          onClick={() => setTab('war')}
          className={`py-1 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
            tab === 'war' ? 'bg-rose-500 text-white' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          ⚔ {lang === 'uz' ? 'Jang' : 'War'}
        </button>
        <button
          type="button"
          onClick={() => setTab('diplo')}
          className={`py-1 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
            tab === 'diplo' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          🤝 {lang === 'uz' ? 'Diplomatiya' : 'Diplomacy'}
        </button>
      </div>

      {tab === 'war' ? (
        <div className="mt-2 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={s.isAlly || s.truceSeconds > 0}
              onClick={() => onAttack(s.id)}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-black transition-colors ${
                s.isAlly || s.truceSeconds > 0
                  ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                  : 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              {t.attack}
            </button>

            <button
              type="button"
              onClick={() => onMissile(s.id)}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-black transition-colors cursor-pointer ${
                canMissile
                  ? 'bg-amber-400 hover:bg-amber-300 text-[#181236]'
                  : 'bg-slate-800/80 text-slate-400'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              {formatShort(missileCost)}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onPropaganda(s.id)}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                canPropaganda
                  ? 'bg-fuchsia-600/85 hover:bg-fuchsia-500 text-white'
                  : 'bg-slate-800/80 text-slate-400'
              }`}
            >
              <Megaphone className="w-3 h-3" />
              {t.propagandaBtn}
            </button>
            <button
              type="button"
              onClick={() => onUltimatum(s.id)}
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-800/85 hover:bg-rose-700 text-[10px] font-extrabold text-white cursor-pointer"
            >
              <ShieldAlert className="w-3 h-3" />
              {t.ultimatumBtn}
            </button>
          </div>

          {s.isAlly && (
            <div className="pt-1.5 border-t border-white/10 space-y-1">
              <button
                type="button"
                onClick={() => onJointAttack(s.id)}
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                  s.canCallAllyAttack
                    ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white'
                    : 'bg-slate-800/80 text-slate-400'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {t.jointAttack}
              </button>
              {onSendTreaty && (
                <button
                  type="button"
                  onClick={() => onSendTreaty(s.id, 'break_pact')}
                  className="w-full py-1 rounded-lg bg-rose-900/80 hover:bg-rose-700 text-rose-100 border border-rose-400/35 text-[10px] font-black cursor-pointer"
                >
                  ⚠️ {lang === 'uz' ? 'Ittifoqni buzish (Xiyonat)' : 'Break Pact (Betray)'}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onAlly(s.id)}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                s.isAlly
                  ? 'bg-emerald-500/30 text-emerald-200 ring-1 ring-emerald-400/70'
                  : 'bg-sky-500 hover:bg-sky-400 text-white'
              }`}
            >
              <Handshake className="w-3.5 h-3.5" />
              {s.isAlly ? `${s.allySeconds}s` : t.ally}
            </button>
            <button
              type="button"
              onClick={() => (onSendTreaty ? onSendTreaty(s.id, 'peace') : onTruce(s.id))}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                s.truceSeconds > 0
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                  : 'bg-emerald-700/80 hover:bg-emerald-600 text-white'
              }`}
            >
              <ShieldHalf className="w-3.5 h-3.5" />
              {s.truceSeconds > 0 ? `${s.truceSeconds}s` : lang === 'uz' ? 'Tinchlik (5d)' : 'Peace (5m)'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => (onSendTreaty ? onSendTreaty(s.id, 'pact') : onTradePact(s.id))}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                s.tradePactSeconds > 0
                  ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-300/60'
                  : 'bg-[#251f52] hover:bg-[#342c70] text-amber-200'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
              {s.tradePactSeconds > 0 ? `${s.tradePactSeconds}s` : lang === 'uz' ? 'Mudofaa pakti' : 'Defense Pact'}
            </button>
            <button
              type="button"
              onClick={() => onVassal(s.id)}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                s.isVassal
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                  : 'bg-amber-600/80 hover:bg-amber-500 text-white'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              {s.isVassal ? t.vassalBtn : `${t.vassalBtn} · 12K`}
            </button>
          </div>

          {s.isAlly && (
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => onSendTroops(s.id)}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-[10px] font-extrabold text-white cursor-pointer"
              >
                <Users className="w-3 h-3" />
                {t.sendTroops}
              </button>
              <button
                type="button"
                onClick={() => onSendGold(s.id)}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  canSendGold
                    ? 'bg-amber-400 hover:bg-amber-300 text-[#181236]'
                    : 'bg-slate-800/80 text-slate-400'
                }`}
              >
                <Coins className="w-3 h-3" />
                {t.sendGold}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
