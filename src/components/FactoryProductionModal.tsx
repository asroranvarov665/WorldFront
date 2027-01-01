import { Coins, Factory, Info, Play, Repeat, Trash2, X } from 'lucide-react';
import {
  PRODUCTION_RECIPES,
  ProducedUnitId,
  calcProductionDuration,
  getProductionRecipe,
  getRecipeDisplay,
} from '../game/production';
import { HudSnapshot, Lang, formatShort } from '../game/types';

interface FactoryProductionModalProps {
  hud: HudSnapshot;
  lang: Lang;
  onQueue: (unit: ProducedUnitId) => void;
  onCancelJob: (index: number) => void;
  onSetAutoFocus: (focus: 'off' | ProducedUnitId) => void;
  onClose: () => void;
}

export function FactoryProductionModal({
  hud,
  lang,
  onQueue,
  onCancelJob,
  onSetAutoFocus,
  onClose,
}: FactoryProductionModalProps) {
  const p = hud.player;
  const res = hud.resources;
  const stock = hud.stockpile;
  const queue = hud.factoryQueue || [];
  const autoFocus = hud.factoryAutoFocus || 'off';
  if (!p || !res || !stock) return null;

  const isMed = hud.mode === 'medieval';
  const visibleRecipes = isMed
    ? PRODUCTION_RECIPES.filter((r) => r.id !== 'paratrooper' && r.id !== 'submarine')
    : PRODUCTION_RECIPES;
  const activeJob = queue[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[500px] hud-panel rounded-2xl p-4 sm:p-5 animate-pop-in max-h-[90vh] overflow-y-auto relative">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-amber-400/25">
          <div className="flex items-center gap-2">
            <Factory className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white leading-tight">
                {isMed
                  ? lang === 'uz'
                    ? 'Ustaxona — O‘rta asrlar qo‘shini'
                    : 'Workshop — Medieval Arsenal'
                  : lang === 'uz'
                    ? 'Zavod va Qurol Ishlab Chiqarish'
                    : 'Factory Production & Arsenal'}
              </h2>
              <p className="text-[11px] text-sky-200">
                {isMed
                  ? lang === 'uz'
                    ? `Bozorlar: ${p.buildings.factory} · Bandargohlar: ${p.buildings.port}`
                    : `Bazaars: ${p.buildings.factory} · Harbors: ${p.buildings.port}`
                  : lang === 'uz'
                    ? `Zavodlar: ${p.buildings.factory} · Portlar: ${p.buildings.port} · Ko'proq zavod = tezroq ishlab chiqarish!`
                    : `Factories: ${p.buildings.factory} · Ports: ${p.buildings.port} · More factories = faster output!`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Resource Stock Strip */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs">
          <div className="p-2 rounded-xl bg-[#131032]/90 border border-amber-400/25">
            <div className="text-[10px] font-sans font-bold text-amber-300 flex items-center justify-center gap-1">
              <Coins className="w-3 h-3" /> {lang === 'uz' ? 'Oltin' : 'Gold'}
            </div>
            <div className="font-black text-white mt-0.5">{formatShort(p.gold)}</div>
            <div className="text-[9px] text-emerald-300">+{formatShort(p.goldRate)}/s</div>
          </div>
          <div className="p-2 rounded-xl bg-[#131032]/90 border border-sky-400/25">
            <div className="text-[10px] font-sans font-bold text-sky-300">
              {isMed ? '🌾' : '🛢'} {isMed ? (lang === 'uz' ? 'Ta’minot' : 'Supplies') : lang === 'uz' ? 'Neft' : 'Oil'}
            </div>
            <div className="font-black text-white mt-0.5">{res.oil}</div>
            <div className="text-[9px] text-emerald-300">+{res.oilRate}/s</div>
          </div>
          <div className="p-2 rounded-xl bg-[#131032]/90 border border-slate-400/25">
            <div className="text-[10px] font-sans font-bold text-slate-200">
              ⚙️ {lang === 'uz' ? 'Temir' : 'Iron'}
            </div>
            <div className="font-black text-white mt-0.5">{res.iron}</div>
            <div className="text-[9px] text-emerald-300">+{res.ironRate}/s</div>
          </div>
        </div>

        {/* Active Production Queue */}
        <div className="mt-3 p-2.5 rounded-xl bg-[#141033]/90 border border-indigo-400/25">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200 mb-1.5">
            <span className="flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5" />
              {lang === 'uz' ? `Ishlab chiqarish navbati (${queue.length}/6)` : `Production Queue (${queue.length}/6)`}
            </span>
            {autoFocus !== 'off' && (
              <button
                type="button"
                onClick={() => onSetAutoFocus('off')}
                className="text-[10px] px-2 py-0.5 rounded bg-rose-500/25 text-rose-200 cursor-pointer"
              >
                {lang === 'uz' ? 'Avto: O‘chirish' : 'Auto: Off'}
              </button>
            )}
          </div>

          {!activeJob ? (
            <div className="text-[11px] text-slate-400 py-1.5 text-center">
              {lang === 'uz'
                ? "Hozir hech narsa ishlab chiqarilmayapti — pastdan texnika tanlang!"
                : 'Factory idle — pick a unit below to manufacture!'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {queue.map((job, idx) => {
                const r = getProductionRecipe(job.unit);
                const disp = getRecipeDisplay(r, isMed, lang);
                const pct = Math.min(100, Math.round((job.progress / Math.max(0.1, job.duration)) * 100));
                return (
                  <div key={`${job.unit}-${idx}`} className="flex items-center gap-2">
                    <span className="text-sm w-5 text-center">{disp.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between text-[10px] font-bold">
                        <span className="text-white">{disp.label}</span>
                        <span className="font-mono text-sky-200">
                          {idx === 0 ? `${pct}% · ${(job.duration - job.progress).toFixed(1)}s` : `${job.duration}s`}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-150"
                          style={{ width: `${idx === 0 ? pct : 0}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCancelJob(idx)}
                      className="p-1 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 cursor-pointer"
                      title={lang === 'uz' ? 'Bekor qilish (80% qaytariladi)' : 'Cancel (80% refund)'}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Unit Recipes List */}
        <div className="mt-3 space-y-2">
          {visibleRecipes.map((r) => {
            const disp = getRecipeDisplay(r, isMed, lang);
            const dur = calcProductionDuration(r.id, p.buildings.factory, p.buildings.port);
            const missingPort = Boolean(r.needsPort && p.buildings.port <= 0);
            const canAfford =
              !missingPort &&
              p.gold >= r.goldCost &&
              res.oil >= r.oilCost &&
              res.iron >= r.ironCost &&
              queue.length < 6;
            const isAuto = autoFocus === r.id;

            return (
              <div
                key={r.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1a1542]/90 border border-indigo-400/25"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-black/30 flex items-center justify-center text-lg shrink-0">
                    {disp.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-white">{disp.label}</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] font-mono font-bold text-emerald-200">
                        {lang === 'uz' ? `Omborda: ${stock[r.id]}` : `Stock: ${stock[r.id]}`}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300">{disp.role}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <span className={p.gold >= r.goldCost ? 'text-amber-200' : 'text-rose-300'}>
                        🪙{formatShort(r.goldCost)}
                      </span>
                      <span className={res.oil >= r.oilCost ? 'text-sky-200' : 'text-rose-300'}>
                        {isMed ? '🌾' : '🛢'}{r.oilCost}
                      </span>
                      <span className={res.iron >= r.ironCost ? 'text-slate-200' : 'text-rose-300'}>
                        ⚙️{r.ironCost}
                      </span>
                      <span className="text-emerald-300">⏱{dur}s</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetAutoFocus(isAuto ? 'off' : r.id)}
                    className={`p-2 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                      isAuto
                        ? 'bg-sky-500 text-white ring-1 ring-sky-200'
                        : 'bg-white/10 hover:bg-white/20 text-slate-300'
                    }`}
                    title={lang === 'uz' ? 'Avtomatik uzluksiz ishlab chiqarish' : 'Auto-produce continuously'}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onQueue(r.id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#1b1236] text-xs font-black cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    {missingPort
                      ? lang === 'uz'
                        ? 'Port kerak'
                        : 'Need Port'
                      : lang === 'uz'
                        ? '+ Chiqarish'
                        : '+ Build'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Crystal-clear Building & Defense Guide (Shahar, Zavod, Port, Qal'a, SAM) */}
        <div className="mt-4 p-3 rounded-xl bg-[#10183a]/90 border border-sky-400/25">
          <div className="text-[11px] font-black text-sky-300 flex items-center gap-1.5 mb-2">
            <Info className="w-3.5 h-3.5" />
            {lang === 'uz' ? "Binolar va Himoya — Nima ish qiladi?" : 'Buildings & Defense Guide'}
          </div>
          <div className="space-y-1.5 text-[11px] text-slate-200 leading-snug">
            <div>
              <strong className="text-orange-300">🏙 Shahar:</strong>{' '}
              {lang === 'uz'
                ? "+650K aholi, +18K askar limiti va +35 oltin/s soliq daromadi."
                : '+650K pop, +18K troop cap, and +35 gold/s tax income.'}
            </div>
            <div>
              <strong className="text-amber-300">🏭 Zavod:</strong>{' '}
              {lang === 'uz'
                ? "+145 oltin/s, +3 temir/s va Tank/Samolyot/Desant ishlab chiqarishni 55% tezlashtiradi."
                : '+145 gold/s, +3 iron/s, and speeds up Tank/Jet/Paratrooper output by 55%.'}
            </div>
            <div>
              <strong className="text-sky-300">⚓ Port (sohilga):</strong>{' '}
              {lang === 'uz'
                ? "+115 oltin/s, +2 neft/s, dengiz savdosi va Kema/Suv osti ishlab chiqarish uchun shart."
                : '+115 gold/s, +2 oil/s, sea trade, and required to build Warships & Submarines.'}
            </div>
            <div>
              <strong className="text-rose-300">🏰 Qal'a (Fort):</strong>{' '}
              {lang === 'uz'
                ? "15 katak radiusdagi chegaraga +75% himoya beradi — dushman hujumini to'xtatadi!"
                : '+75% defense bonus within 15 tiles — stops enemy pushes at the border!'}
            </div>
            <div>
              <strong className="text-purple-300">📡 SAM (Havo mudofaasi):</strong>{' '}
              {lang === 'uz'
                ? "Dushman otgan oddiy raketalarni avtomatik havoda urib tushiradi."
                : 'Automatically intercepts incoming enemy missiles in mid-air.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
