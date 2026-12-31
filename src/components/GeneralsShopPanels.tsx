import { Award, Check, Sparkles, X } from 'lucide-react';
import { COSMETIC_SHOP, CosmeticId, GENERALS, GeneralId } from '../game/content';
import { HudSnapshot, Lang, UI_TEXT, formatShort } from '../game/types';

interface GeneralsPanelProps {
  hud: HudSnapshot;
  lang: Lang;
  onHire: (id: GeneralId) => void;
  onClose: () => void;
}

export function GeneralsPanel({ hud, lang, onHire, onClose }: GeneralsPanelProps) {
  const t = UI_TEXT[lang];
  const gold = hud.player?.gold ?? 0;

  return (
    <div className="fixed top-[60px] left-1/2 -translate-x-1/2 z-30 hud-panel rounded-2xl p-3.5 w-[min(94vw,430px)] animate-pop-in pointer-events-auto">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-sm font-black text-amber-300">
          <Award className="w-4 h-4" />
          <span>{t.generalsTitle}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {GENERALS.map((g) => {
          const active = hud.activeGeneral === g.id;
          const canAfford = gold >= g.cost;
          return (
            <div
              key={g.id}
              className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                active
                  ? 'bg-amber-400/20 border-amber-300/80'
                  : 'bg-[#171336]/90 border-indigo-400/25'
              }`}
            >
              <img
                src={g.portrait}
                alt={g.name[lang]}
                className="w-12 h-12 rounded-xl object-cover border border-amber-300/50 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black text-white truncate">{g.name[lang]}</div>
                <div className="text-[10px] font-semibold text-sky-200 leading-tight mt-0.5">
                  {g.buffDesc[lang]}
                </div>
                <button
                  type="button"
                  disabled={active}
                  onClick={() => onHire(g.id)}
                  className={`mt-1.5 w-full py-1 px-2 rounded-lg text-[10px] font-black transition-colors flex items-center justify-center gap-1 ${
                    active
                      ? 'bg-emerald-500/30 text-emerald-200 cursor-default'
                      : canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-[#1b1236] cursor-pointer'
                        : 'bg-slate-800/80 text-slate-400 cursor-pointer'
                  }`}
                >
                  {active ? (
                    <>
                      <Check className="w-3 h-3" />
                      {t.hiredBtn}
                    </>
                  ) : (
                    `${t.hireBtn} · ${formatShort(g.cost)}`
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ShopPanelProps {
  hud: HudSnapshot;
  lang: Lang;
  onBuyOrEquip: (id: CosmeticId) => void;
  onClose: () => void;
}

export function ShopPanel({ hud, lang, onBuyOrEquip, onClose }: ShopPanelProps) {
  const t = UI_TEXT[lang];
  const gold = hud.player?.gold ?? 0;

  return (
    <div className="fixed top-[60px] left-1/2 -translate-x-1/2 z-30 hud-panel rounded-2xl p-3.5 w-[min(94vw,430px)] animate-pop-in pointer-events-auto">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-sm font-black text-pink-300">
          <Sparkles className="w-4 h-4" />
          <span>{t.shopTitle}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {COSMETIC_SHOP.map((item) => {
          const owned = item.cost === 0 || hud.unlockedCosmetics.includes(item.id);
          const equipped =
            item.slot === 'hat' ? hud.equippedHat === item.id : hud.equippedAura === item.id;
          const canAfford = gold >= item.cost;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onBuyOrEquip(item.id)}
              className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all cursor-pointer ${
                equipped
                  ? 'bg-amber-400/25 border-amber-300 ring-1 ring-amber-300'
                  : owned
                    ? 'bg-indigo-500/20 border-indigo-400/40 hover:bg-indigo-500/35'
                    : canAfford
                      ? 'bg-[#1a153a]/90 border-white/15 hover:border-amber-300/60'
                      : 'bg-[#120f29]/80 border-white/10 opacity-60'
              }`}
            >
              <span className="text-2xl leading-none mb-1">{item.emoji}</span>
              <span className="text-[10px] font-extrabold text-white text-center leading-tight">
                {item.label[lang]}
              </span>
              <span
                className={`mt-1 text-[9px] font-mono font-black ${
                  equipped ? 'text-amber-300' : owned ? 'text-emerald-300' : 'text-sky-200'
                }`}
              >
                {equipped ? t.equippedBtn : owned ? t.equipBtn : formatShort(item.cost)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
