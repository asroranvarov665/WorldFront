import { useState } from 'react';
import {
  Crosshair,
  Flame,
  Shield,
  Swords,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { TECH_COSTS } from '../game/empires';
import { HudSnapshot, Lang, TechState, UI_TEXT, formatShort } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface TechPanelProps {
  hud: HudSnapshot;
  lang: Lang;
  onUpgrade: (branch: keyof TechState) => void;
  onClose: () => void;
}

const TECH_ROWS: Array<{
  key: keyof TechState;
  labelKey: 'techAttack' | 'techGrowth' | 'techWeapons' | 'techDefense';
  bonusText: Record<Lang, string>;
  color: string;
  Icon: typeof Swords;
}> = [
  {
    key: 'attack',
    labelKey: 'techAttack',
    bonusText: { uz: '+15% hujum / daraja', en: '+15% attack / tier' },
    color: '#f87171',
    Icon: Swords,
  },
  {
    key: 'growth',
    labelKey: 'techGrowth',
    bonusText: { uz: "+20% qo'shin o'sishi / daraja", en: '+20% troop growth / tier' },
    color: '#4ade80',
    Icon: TrendingUp,
  },
  {
    key: 'weapons',
    labelKey: 'techWeapons',
    bonusText: { uz: '-15% raketa & yadro narxi', en: '-15% missile & nuke cost' },
    color: '#facc15',
    Icon: Crosshair,
  },
  {
    key: 'defense',
    labelKey: 'techDefense',
    bonusText: { uz: '+15% himoya & SAM / daraja', en: '+15% defense & SAM / tier' },
    color: '#a78bfa',
    Icon: Shield,
  },
];

export function TechPanel({ hud, lang, onUpgrade, onClose }: TechPanelProps) {
  const t = UI_TEXT[lang];
  const gold = hud.player?.gold ?? 0;

  return (
    <div className="fixed top-14 left-3 z-30 w-[290px] sm:w-[320px] hud-panel rounded-2xl p-3.5 animate-pop-in pointer-events-auto shadow-2xl">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-indigo-400/20">
        <span className="text-xs sm:text-sm font-black text-amber-300 uppercase tracking-wide">
          {t.techTitle}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2.5 space-y-2">
        {TECH_ROWS.map((row) => {
          const lvl = hud.tech[row.key];
          const max = lvl >= 3;
          const cost = max ? 0 : TECH_COSTS[lvl];
          const canAfford = !max && gold >= cost;
          const Icon = row.Icon;

          return (
            <div
              key={row.key}
              className="flex items-center gap-2.5 p-2 rounded-xl bg-[#131032]/85 border border-indigo-400/20"
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${row.color}22`, border: `1px solid ${row.color}55` }}
              >
                <Icon className="w-4 h-4" style={{ color: row.color }} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-white truncate">{t[row.labelKey]}</div>
                <div className="text-[10px] text-slate-300 truncate">{row.bonusText[lang]}</div>
                <div className="mt-1 flex items-center gap-1">
                  {[0, 1, 2].map((pip) => (
                    <span
                      key={pip}
                      className="h-1.5 flex-1 rounded-full"
                      style={{
                        backgroundColor: pip < lvl ? row.color : 'rgba(148,163,184,0.22)',
                      }}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={max || !canAfford}
                onClick={() => onUpgrade(row.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-black shrink-0 transition-colors ${
                  max
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 cursor-default'
                    : canAfford
                      ? 'bg-amber-400 hover:bg-amber-300 text-[#1b1236] cursor-pointer'
                      : 'bg-slate-800/80 text-slate-400 cursor-not-allowed'
                }`}
              >
                {max ? 'MAX' : formatShort(cost)}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface CoalitionPanelProps {
  hud: HudSnapshot;
  lang: Lang;
  onForm: (name: string) => void;
  onStrike: () => void;
  onClose: () => void;
}

export function CoalitionPanel({ hud, lang, onForm, onStrike, onClose }: CoalitionPanelProps) {
  const t = UI_TEXT[lang];
  const [name, setName] = useState(lang === 'uz' ? 'Turon Ittifoqi' : 'Grand Coalition');
  const col = hud.coalition;

  return (
    <div className="fixed top-14 left-3 z-30 w-[290px] sm:w-[320px] hud-panel rounded-2xl p-3.5 animate-pop-in pointer-events-auto shadow-2xl">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-indigo-400/20">
        <span className="text-xs sm:text-sm font-black text-sky-300 uppercase tracking-wide flex items-center gap-1.5">
          <Users className="w-4 h-4" />
          {t.coalitionBtn}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!col ? (
        <div className="mt-3 space-y-2.5">
          <input
            type="text"
            maxLength={22}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'uz' ? 'Blok nomi...' : 'Bloc name...'}
            className="w-full px-3 py-2 rounded-lg bg-[#151238] border border-indigo-400/30 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <button
            type="button"
            onClick={() => onForm(name.trim() || (lang === 'uz' ? 'Turon Ittifoqi' : 'Grand Coalition'))}
            className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black cursor-pointer transition-colors"
          >
            {t.coalitionCreate}
          </button>
          <p className="text-[11px] text-slate-300 text-center">{t.coalitionJoinHint}</p>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-sky-500/15 border border-sky-400/35">
            <span className="text-xs font-black text-white truncate">{col.name}</span>
            <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
              +{col.bonusGoldRate}/s
            </span>
          </div>

          <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
            {col.members.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#131032]/85 border border-indigo-400/20"
              >
                <FlagBallIcon iso={m.iso} size={20} />
                <span className="text-xs font-bold text-white truncate flex-1">{m.name}</span>
                {m.id === col.leaderId && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                    ★
                  </span>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onStrike}
            className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Flame className="w-4 h-4" />
            {t.coalitionAttack}
          </button>
        </div>
      )}
    </div>
  );
}
