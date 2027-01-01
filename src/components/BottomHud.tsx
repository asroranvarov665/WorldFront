import { useState } from 'react';
import { Coins, Info, Shield, Swords, Users, X } from 'lucide-react';
import { HudSnapshot, Lang, UI_TEXT, formatShort } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface BottomHudProps {
  hud: HudSnapshot;
  lang: Lang;
  onSetRatio: (r: number) => void;
  onFocusPlayer: () => void;
}

const RATIOS = [0.1, 0.25, 0.5, 0.75, 1];

export function BottomHud({ hud, lang, onSetRatio, onFocusPlayer }: BottomHudProps) {
  const [showIncome, setShowIncome] = useState(false);
  const p = hud.player;
  if (!p) return null;
  const t = UI_TEXT[lang];
  const troopPct = Math.min(100, Math.round((p.troops / Math.max(1, p.maxTroops)) * 100));
  const sendAmount = Math.floor(p.troops * hud.attackRatio);
  const inc = hud.incomeBreakdown;
  const mines = hud.ownedMines;

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-2 z-20 pointer-events-auto w-[calc(100vw-12px)] max-w-[780px]">
      {/* Crystal-clear Income / Resource Sources Popover */}
      {showIncome && inc && (
        <div className="mb-2 mx-auto max-w-[330px] hud-panel rounded-xl p-3 text-xs border border-amber-300/40 shadow-2xl animate-pop-in">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-indigo-400/20">
            <span className="font-black text-amber-300 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Daromad manbalari (har soniyada)' : 'Gold Income Sources (/sec)'}
            </span>
            <button
              type="button"
              onClick={() => setShowIncome(false)}
              className="p-0.5 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-300 font-sans font-bold">
                {lang === 'uz' ? '🏛 Davlat byudjeti (asosiy)' : '🏛 Base Treasury'}
              </span>
              <span className="text-emerald-300 font-bold">+{formatShort(inc.base)}/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300 font-sans font-bold">
                {lang === 'uz' ? '🗺 Hudud solig‘i' : '🗺 Territory Tax'}
              </span>
              <span className="text-emerald-300 font-bold">+{formatShort(inc.tiles)}/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300 font-sans font-bold">
                {lang === 'uz' ? `🏙 Shaharlar (x${p.buildings.city})` : `🏙 Cities (x${p.buildings.city})`}
              </span>
              <span className="text-emerald-300 font-bold">+{formatShort(inc.cities)}/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300 font-sans font-bold">
                {lang === 'uz' ? `🏭 Zavodlar (x${p.buildings.factory})` : `🏭 Factories (x${p.buildings.factory})`}
              </span>
              <span className="text-amber-200 font-bold">+{formatShort(inc.factories)}/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300 font-sans font-bold">
                {lang === 'uz' ? `⚓ Portlar (x${p.buildings.port})` : `⚓ Ports (x${p.buildings.port})`}
              </span>
              <span className="text-sky-300 font-bold">+{formatShort(inc.ports)}/s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300 font-sans font-bold">
                {lang === 'uz'
                  ? `⛏ Konlar (🛢${mines.oil} 💎${mines.gold} ⚙️${mines.iron})`
                  : `⛏ Mines (🛢${mines.oil} 💎${mines.gold} ⚙️${mines.iron})`}
              </span>
              <span className="text-yellow-300 font-bold">+{formatShort(inc.mines)}/s</span>
            </div>
            {inc.diplomacy > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-300 font-sans font-bold">
                  {lang === 'uz' ? '🤝 Savdo / Vassal / Ittifoq' : '🤝 Trade / Vassals / Pact'}
                </span>
                <span className="text-cyan-300 font-bold">+{formatShort(inc.diplomacy)}/s</span>
              </div>
            )}
            <div className="pt-1 mt-1 border-t border-indigo-400/20 flex justify-between text-xs font-black">
              <span className="text-white font-sans">{lang === 'uz' ? 'Jami daromad' : 'Total'}</span>
              <span className="text-amber-300">+{formatShort(inc.total)}/s</span>
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-indigo-400/15 text-[10px] text-sky-200 leading-snug">
            {lang === 'uz'
              ? "💡 Ko'proq oltin uchun: pastdagi menyudan Zavod/Port quring yoki xaritadagi 🛢 Neft, 💎 Oltin va ⚙️ Temir konlarini egallang!"
              : '💡 Build Factories/Ports below or capture 🛢 Oil, 💎 Gold & ⚙️ Iron mines on the map!'}
          </div>
        </div>
      )}

      <div className="hud-panel rounded-xl px-2 sm:px-3.5 py-1.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        {/* Top/Left row: Player flag + Troops + Gold + Mines */}
        <div className="flex items-center justify-between gap-2 sm:flex-1 min-w-0">
          <button
            type="button"
            onClick={onFocusPlayer}
            className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
            title={t.focusMe}
          >
            <FlagBallIcon iso={p.iso} size={30} isPlayer />
            <div className="text-left min-w-0 hidden md:block">
              <div className="text-[13px] font-black text-white leading-tight truncate max-w-[110px] flex items-center gap-1">
                {lang === 'uz' ? p.nameUz : p.name}
                {p.shieldTimer > 0 && <Shield className="w-3 h-3 text-cyan-300 shrink-0" />}
              </div>
              <div className="text-[10px] font-bold text-slate-300 tabular-nums">
                {p.worldPct.toFixed(1)}%
              </div>
            </div>
          </button>

          {/* Troops Gauge */}
          <div className="flex flex-col flex-1 min-w-[92px] max-w-[175px]">
            <div className="flex items-center justify-between text-[9px] font-bold text-sky-300 leading-none">
              <span className="flex items-center gap-0.5 uppercase">
                <Users className="w-2.5 h-2.5 shrink-0" />
                {formatShort(p.troops)}
              </span>
              <span className="text-emerald-300 font-mono tabular-nums">
                +{formatShort(p.troopRate)}/s
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-900/90 rounded-full overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-[width] duration-150"
                style={{ width: `${troopPct}%` }}
              />
            </div>
          </div>

          {/* Clickable Gold + Income Breakdown trigger */}
          <button
            type="button"
            onClick={() => setShowIncome((v) => !v)}
            className={`flex flex-col items-end shrink-0 px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
              showIncome ? 'bg-amber-400/25 ring-1 ring-amber-300/70' : 'hover:bg-white/10'
            }`}
            title={lang === 'uz' ? "Daromad qayerdan kelayotganini ko'rish" : 'View gold income sources'}
          >
            <div className="flex items-center gap-1 text-[12px] sm:text-[14px] font-black font-mono text-amber-200 tabular-nums leading-none">
              <Coins className="w-3 h-3 text-amber-300 shrink-0" />
              {formatShort(p.gold)}
              <Info className="w-2.5 h-2.5 text-sky-300 opacity-80" />
            </div>
            <div className="text-[9px] font-mono font-bold text-emerald-300 tabular-nums leading-none mt-0.5">
              +{formatShort(p.goldRate)}/s
              {(mines.oil + mines.gold + mines.iron) > 0 && (
                <span className="ml-1 text-yellow-200 hidden sm:inline">
                  · 🛢{mines.oil} 💎{mines.gold} ⚙️{mines.iron}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Attack Ratio Selector */}
        <div className="flex items-center justify-between sm:justify-center gap-1.5 shrink-0">
          <span className="flex items-center gap-1 text-[9px] font-mono font-bold text-emerald-300 tabular-nums whitespace-nowrap">
            <Swords className="w-2.5 h-2.5" />
            {formatShort(sendAmount)}
          </span>
          <div className="flex items-center gap-0.5 bg-[#141033]/90 p-0.5 rounded-lg border border-indigo-400/25">
            {RATIOS.map((r) => {
              const active = Math.abs(hud.attackRatio - r) < 0.01;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => onSetRatio(r)}
                  className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md text-[10px] font-mono font-extrabold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-[#181236] shadow-sm'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {Math.round(r * 100)}%
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
