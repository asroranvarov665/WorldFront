import { useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, Send, ShieldCheck } from 'lucide-react';
import {
  REQUIRED_CHANNEL_HANDLE,
  REQUIRED_CHANNEL_URL,
  checkChannelSubscription,
  openRequiredChannel,
  telegramHaptic,
} from '../game/telegram';
import { Lang } from '../game/types';

interface ChannelSubscribeGateProps {
  lang: Lang;
  initData: string;
  inTelegram: boolean;
  onChangeLang: (lang: Lang) => void;
  onSubscribed: () => void;
}

export function ChannelSubscribeGate({
  lang,
  initData,
  inTelegram,
  onChangeLang,
  onSubscribed,
}: ChannelSubscribeGateProps) {
  const [clickedChannel, setClickedChannel] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);

  const handleOpenChannel = (e?: React.MouseEvent<HTMLAnchorElement>) => {
    setClickedChannel(true);
    setStatusMsg(null);
    telegramHaptic('light');
    if (inTelegram && openRequiredChannel()) {
      e?.preventDefault();
    }
  };

  const handleVerify = async () => {
    setStatusMsg(null);
    // In Telegram Mini App, verify real membership server-side via Bot API getChatMember
    if (initData) {
      setChecking(true);
      const res = await checkChannelSubscription(initData);
      setChecking(false);

      if (res.subscribed) {
        telegramHaptic('success');
        onSubscribed();
        return;
      }

      if (res.verified && !res.subscribed) {
        telegramHaptic('error');
        setStatusMsg({
          text:
            lang === 'uz'
              ? `Hali ${REQUIRED_CHANNEL_HANDLE} kanaliga obuna bo‘lmagansiz. Avval kanalga qo‘shiling, so‘ng qayta tekshiring.`
              : `You are not subscribed to ${REQUIRED_CHANNEL_HANDLE} yet. Please join the channel and check again.`,
          isError: true,
        });
        return;
      }

      // If bot cannot inspect channel members yet (e.g., not yet added as admin), allow once user tapped the channel link
      if (!clickedChannel) {
        setStatusMsg({
          text:
            lang === 'uz'
              ? `Avval «Kanalga obuna bo‘lish» tugmasini bosib, ${REQUIRED_CHANNEL_HANDLE} kanaliga kiring.`
              : `Please tap "Subscribe to Channel" and join ${REQUIRED_CHANNEL_HANDLE} first.`,
          isError: true,
        });
        return;
      }
      telegramHaptic('success');
      onSubscribed();
      return;
    }

    // Standard web browser: require opening the channel link first, then persist subscription locally
    if (!clickedChannel) {
      setStatusMsg({
        text:
          lang === 'uz'
            ? `Avval ${REQUIRED_CHANNEL_HANDLE} kanalini ochib, obuna bo‘ling.`
            : `Please open ${REQUIRED_CHANNEL_HANDLE} and subscribe first.`,
        isError: true,
      });
      return;
    }
    onSubscribed();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070f38]/88 backdrop-blur-md">
      <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#172159] via-[#101846] to-[#0b1033] border border-sky-300/30 shadow-[0_24px_80px_rgba(0,0,0,0.65)] p-6 text-center space-y-5 animate-pop-in">
        {/* Language switcher */}
        <div className="absolute top-3.5 right-3.5 flex items-center gap-1 bg-black/25 p-0.5 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => onChangeLang('uz')}
            className={`px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
              lang === 'uz' ? 'bg-amber-400 text-[#191233]' : 'text-slate-300 hover:text-white'
            }`}
          >
            UZ
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
              lang === 'en' ? 'bg-amber-400 text-[#191233]' : 'text-slate-300 hover:text-white'
            }`}
          >
            EN
          </button>
        </div>

        {/* Telegram channel emblem */}
        <div className="mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-[0_0_32px_rgba(56,189,248,0.45)] ring-4 ring-sky-300/25">
          <Send className="w-9 h-9 text-white -translate-x-0.5 translate-y-0.5" />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-300/30 text-sky-200 text-xs font-black tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
            {REQUIRED_CHANNEL_HANDLE}
          </div>
          <h1 className="text-xl font-black text-white tracking-tight pt-1">
            {lang === 'uz' ? 'Kanalga obuna bo‘ling!' : 'Subscribe to Continue!'}
          </h1>
          <p className="text-xs leading-relaxed text-sky-100/80">
            {lang === 'uz'
              ? `O‘yinni boshlash uchun rasmiy ${REQUIRED_CHANNEL_HANDLE} Telegram kanalimizga obuna bo‘ling. Yangiliklar, yangi xaritalar va turnirlarni o‘tkazib yubormang!`
              : `Please subscribe to our official ${REQUIRED_CHANNEL_HANDLE} Telegram channel to unlock the game and stay updated on new maps & tournaments!`}
          </p>
        </div>

        <div className="space-y-2.5">
          <a
            href={REQUIRED_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenChannel}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 hover:brightness-110 active:scale-[0.98] text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all"
          >
            <Send className="w-4 h-4" />
            {lang === 'uz' ? 'Kanalga obuna bo‘lish' : 'Subscribe to Channel'}
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <button
            type="button"
            disabled={checking}
            onClick={() => void handleVerify()}
            className={`w-full py-3 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60 ${
              clickedChannel || initData
                ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1b1236] shadow-lg shadow-amber-500/20'
                : 'bg-white/10 text-sky-100 border border-white/15 hover:bg-white/15'
            }`}
          >
            {checking ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            {checking
              ? lang === 'uz'
                ? 'Tekshirilmoqda...'
                : 'Checking...'
              : lang === 'uz'
                ? 'Obuna bo‘ldim — O‘yinga kirish'
                : 'I Subscribed — Play'}
          </button>
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] font-bold border ${
              statusMsg.isError
                ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <p className="text-[10px] text-slate-400">
          {lang === 'uz'
            ? 'Bir marta obuna bo‘lgandan keyin qayta so‘ralmaydi.'
            : 'Once subscribed, you will not be asked again.'}
        </p>
      </div>
    </div>
  );
}
