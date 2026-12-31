import { Crown, Shield, Star, Swords } from 'lucide-react';
import { EmpireRiseEvent, Lang, UI_TEXT } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface EmpireRiseBannerProps {
  event: EmpireRiseEvent;
  customMotto?: string;
  lang: Lang;
  onClose: () => void;
}

export function EmpireRiseBanner({ event, customMotto, lang, onClose }: EmpireRiseBannerProps) {
  const t = UI_TEXT[lang];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0d18]/72 backdrop-blur-[3px] pointer-events-auto">
      <div className="relative w-full max-w-[440px] rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#2c2519]/95 via-[#1f1a14]/96 to-[#14100d]/97 shadow-[0_24px_80px_rgba(0,0,0,0.8)] px-6 pt-12 pb-6 text-center animate-pop-in">
        {/* Top Crest: Flag framed by Golden Crowns */}
        <div className="absolute -top-9 left-1/2 -translate-x-1/2 flex items-center gap-4">
          <Crown className="w-9 h-9 text-amber-400 drop-shadow-[0_2px_8px_rgba(250,204,21,0.5)] -rotate-12 fill-amber-400/25" />
          <div className="p-1.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 shadow-[0_6px_20px_rgba(0,0,0,0.7)]">
            <FlagBallIcon iso={event.iso} size={56} isKing isPlayer mood="king" />
          </div>
          <Crown className="w-9 h-9 text-amber-400 drop-shadow-[0_2px_8px_rgba(250,204,21,0.5)] rotate-12 fill-amber-400/25" />
        </div>

        {/* Decorative Inner Frame Line */}
        <div className="inline-block px-3 py-0.5 rounded bg-amber-950/60 border border-amber-400/35 text-[10px] font-black uppercase tracking-[0.22em] text-amber-200">
          {event.subtitle}
        </div>

        <h2
          className="mt-2.5 text-2xl sm:text-3xl font-black tracking-wide uppercase drop-shadow-[0_3px_10px_rgba(0,0,0,0.9)]"
          style={{ color: '#fde047' }}
        >
          {event.title}
        </h2>

        <p className="mt-1 text-xs italic font-semibold text-amber-100/80">
          {customMotto || event.motto}
        </p>

        <div className="my-3.5 h-px bg-gradient-to-r from-transparent via-amber-400/50 to-transparent" />

        {/* Two Passive Empire Buff Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
          <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#15120e]/90 border border-amber-400/30">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-amber-200 truncate">{event.buff1Title}</div>
              <div className="text-[11px] font-semibold text-amber-50/85 leading-snug">
                {event.buff1Desc}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#15120e]/90 border border-amber-400/30">
            <div className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-amber-200 truncate">{event.buff2Title}</div>
              <div className="text-[11px] font-semibold text-amber-50/85 leading-snug">
                {event.buff2Desc}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 px-5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 border border-amber-200 text-[#1d1408] font-black text-sm uppercase tracking-wider shadow-[0_4px_0_#78350f] active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <Shield className="w-4 h-4 fill-[#1d1408]/20" />
          {t.empireBannerClose}
        </button>
      </div>
    </div>
  );
}
