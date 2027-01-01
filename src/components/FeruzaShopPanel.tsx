import { useState } from 'react';
import { Check, Gem, ShoppingBag } from 'lucide-react';
import { FERUZA_SHOP_ITEMS, ShopCategory, ShopItem } from '../game/shop';
import { Lang } from '../game/types';

interface FeruzaShopPanelProps {
  lang: Lang;
  feruza: number;
  ownedItems: string[];
  activeFrame: string;
  activeTitle: string;
  activeChatBadge: string;
  activeSkin: string;
  onBuy: (item: ShopItem) => void;
  onEquip: (item: ShopItem) => void;
}

const CATS: Array<{ id: ShopCategory; uz: string; en: string }> = [
  { id: 'frame', uz: 'Ramka', en: 'Frames' },
  { id: 'title', uz: 'Unvon', en: 'Titles' },
  { id: 'badge', uz: 'Belgi', en: 'Badges' },
  { id: 'skin', uz: 'Aura', en: 'Auras' },
];

export function FeruzaShopPanel({
  lang,
  feruza,
  ownedItems,
  activeFrame,
  activeTitle,
  activeChatBadge,
  activeSkin,
  onBuy,
  onEquip,
}: FeruzaShopPanelProps) {
  const [cat, setCat] = useState<ShopCategory>('frame');
  const items = FERUZA_SHOP_ITEMS.filter((i) => i.category === cat);

  const isEquipped = (item: ShopItem) => {
    if (item.category === 'frame') return activeFrame === item.value;
    if (item.category === 'title') return activeTitle === item.value;
    if (item.category === 'badge') return activeChatBadge === item.value;
    return activeSkin === item.value;
  };

  return (
    <div className="space-y-2.5">
      {/* Feruza Balance Header */}
      <div className="p-3 rounded-xl bg-gradient-to-r from-teal-950/90 to-indigo-950/90 border border-teal-400/35 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-teal-400/20 border border-teal-300/40 flex items-center justify-center shrink-0">
            <Gem className="w-5 h-5 text-teal-300" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-white">
              {lang === 'uz' ? 'Feruza Do‘koni' : 'Feruza Shop'}
            </div>
            <div className="text-[10px] text-teal-200 truncate">
              {lang === 'uz'
                ? 'Har g‘alaba va fath uchun Feruza beriladi!'
                : 'Earn Feruza from every win & conquest!'}
            </div>
          </div>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-black/35 border border-teal-300/40 font-mono text-sm font-black text-teal-300 shrink-0">
          💎 {feruza}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-[#120e30]/90 p-1 rounded-xl border border-indigo-400/20">
        {CATS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
              cat === c.id ? 'bg-teal-400 text-[#0d1c2e]' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            {lang === 'uz' ? c.uz : c.en}
          </button>
        ))}
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[250px] overflow-y-auto pr-0.5">
        {items.map((item) => {
          const owned = ownedItems.includes(item.id);
          const equipped = owned && isEquipped(item);
          const canBuy = !owned && feruza >= item.price;

          return (
            <div
              key={item.id}
              className="p-2.5 rounded-xl bg-[#17133d]/90 border border-indigo-400/25 flex items-center gap-2.5"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
                style={{
                  backgroundColor: `${item.accent}22`,
                  border: `1.5px solid ${item.accent}88`,
                }}
              >
                {item.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-white truncate">{item.label[lang]}</div>
                <div className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                  {item.desc[lang]}
                </div>
              </div>
              <div className="shrink-0">
                {equipped ? (
                  <span className="px-2 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-black flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    {lang === 'uz' ? 'Faol' : 'On'}
                  </span>
                ) : owned ? (
                  <button
                    type="button"
                    onClick={() => onEquip(item)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-[10px] font-black cursor-pointer"
                  >
                    {lang === 'uz' ? 'Taqish' : 'Equip'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuy(item)}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-400 hover:bg-teal-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#0b1929] text-[10px] font-mono font-black flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    {item.price}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
