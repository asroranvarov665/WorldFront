import { Coins, Crosshair, Crown, Flame, Handshake, Megaphone, ScrollText, ShieldAlert, ShieldHalf, Swords, Users, X } from 'lucide-react';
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
  onClose,
}: NationInspectorProps) {
  const s = hud.selectedNation;
  if (!s) return null;
  const t = UI_TEXT[lang];
  const missileCost = hud.buildingCosts.missile;
  const playerGold = hud.player?.gold ?? 0;
  const canMissile = playerGold >= missileCost;
  const canSendGold = playerGold >= 5000;
  const canPropaganda = playerGold >= 8500;

  return (
    <div className="fixed left-3 top-[60px] z-20 hud-panel rounded-xl p-2.5 w-[252px] animate-pop-in pointer-events-auto">
      <div className="flex items-center gap-2">
        <div className="relative shrink-0">
          <img
            src={s.leaderPortrait}
            alt={s.leaderName}
            className="w-10 h-10 rounded-lg object-cover border border-amber-300/60"
          />
          <div className="absolute -bottom-1 -right-1">
            <FlagBallIcon iso={s.iso} size={18} />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-black text-white truncate">
            {lang === 'uz' ? s.nameUz : s.name}
          </div>
          <div className="text-[10px] font-semibold text-amber-200 truncate">
            {s.leaderName} · {s.leaderTitle}
          </div>
          <div className="text-[10px] font-mono text-slate-300 tabular-nums">
            #{s.rank} · {s.worldPct.toFixed(1)}% · {formatShort(s.troops)}
            {s.unrestPct > 0 && (
              <span className="ml-1 text-rose-300">· {Math.round(s.unrestPct)}%</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer self-start"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 mt-2">
        <button
          type="button"
          disabled={s.isAlly || s.truceSeconds > 0}
          onClick={() => onAttack(s.id)}
          className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition-colors ${
            s.isAlly || s.truceSeconds > 0
              ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
              : 'bg-rose-500/85 hover:bg-rose-500 text-white cursor-pointer'
          }`}
        >
          <Swords className="w-3.5 h-3.5 mb-0.5" />
          {t.attack}
        </button>

        <button
          type="button"
          onClick={() => onAlly(s.id)}
          className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
            s.isAlly
              ? 'bg-emerald-500/30 text-emerald-200 ring-1 ring-emerald-400/70 hover:bg-emerald-500/40'
              : 'bg-sky-500/80 hover:bg-sky-500 text-white'
          }`}
        >
          <Handshake className="w-3.5 h-3.5 mb-0.5" />
          {s.isAlly ? `${s.allySeconds}s` : t.ally}
        </button>

        <button
          type="button"
          onClick={() => onMissile(s.id)}
          className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
            canMissile
              ? 'bg-amber-500/85 hover:bg-amber-400 text-[#181236]'
              : 'bg-slate-800/80 text-slate-400'
          }`}
          title={formatShort(missileCost)}
        >
          <Crosshair className="w-3.5 h-3.5 mb-0.5" />
          {formatShort(missileCost)}
        </button>
      </div>

      {/* Diplomacy Treaties & Radio Propaganda */}
      <div className="grid grid-cols-3 gap-1 mt-1.5">
        <button
          type="button"
          onClick={() => onTruce(s.id)}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9px] font-extrabold transition-colors cursor-pointer ${
            s.truceSeconds > 0
              ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
              : 'bg-[#251f52]/90 hover:bg-[#342c70] text-sky-200'
          }`}
        >
          <ShieldHalf className="w-3 h-3 mb-0.5" />
          <span className="truncate w-full text-center">
            {s.truceSeconds > 0 ? `${s.truceSeconds}s` : t.truceBtn}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTradePact(s.id)}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9px] font-extrabold transition-colors cursor-pointer ${
            s.tradePactSeconds > 0
              ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-300/60'
              : 'bg-[#251f52]/90 hover:bg-[#342c70] text-amber-200'
          }`}
        >
          <ScrollText className="w-3 h-3 mb-0.5" />
          <span className="truncate w-full text-center">
            {s.tradePactSeconds > 0 ? `${s.tradePactSeconds}s` : t.tradePactBtn}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onPropaganda(s.id)}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9px] font-extrabold transition-colors cursor-pointer ${
            canPropaganda
              ? 'bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white'
              : 'bg-slate-800/80 text-slate-400'
          }`}
          title="8.5K"
        >
          <Megaphone className="w-3 h-3 mb-0.5" />
          <span className="truncate w-full text-center">{t.propagandaBtn}</span>
        </button>
      </div>

      {/* Vassal & Ultimatum Controls */}
      <div className="grid grid-cols-2 gap-1 mt-1.5">
        <button
          type="button"
          onClick={() => onVassal(s.id)}
          className={`flex items-center justify-center gap-1 py-1 px-2 rounded-lg text-[9px] font-extrabold transition-colors cursor-pointer ${
            s.isVassal
              ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
              : 'bg-amber-600/75 hover:bg-amber-500 text-white'
          }`}
          title="12K"
        >
          <Crown className="w-3 h-3" />
          <span className="truncate">{s.isVassal ? `${t.vassalBtn}` : `${t.vassalBtn} · 12K`}</span>
        </button>

        <button
          type="button"
          onClick={() => onUltimatum(s.id)}
          className="flex items-center justify-center gap-1 py-1 px-2 rounded-lg bg-rose-700/80 hover:bg-rose-600 text-[9px] font-extrabold text-white transition-colors cursor-pointer"
        >
          <ShieldAlert className="w-3 h-3" />
          <span className="truncate">{t.ultimatumBtn}</span>
        </button>
      </div>

      {/* Ally Aid & Joint Attack Controls */}
      {s.isAlly && (
        <div className="mt-2 pt-2 border-t border-emerald-400/20 space-y-1.5">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => onSendTroops(s.id)}
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-[10px] font-extrabold text-white transition-colors cursor-pointer"
            >
              <Users className="w-3 h-3" />
              {t.sendTroops}
            </button>
            <button
              type="button"
              onClick={() => onSendGold(s.id)}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer ${
                canSendGold
                  ? 'bg-amber-500/85 hover:bg-amber-400 text-[#181236]'
                  : 'bg-slate-800/80 text-slate-400'
              }`}
            >
              <Coins className="w-3 h-3" />
              {t.sendGold}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onJointAttack(s.id)}
            className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-black transition-colors cursor-pointer ${
              s.canCallAllyAttack
                ? 'bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 text-white shadow'
                : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span className="truncate">
              {t.jointAttack}
              {s.allyWarTargetName ? ` (${s.allyWarTargetName})` : ''}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
