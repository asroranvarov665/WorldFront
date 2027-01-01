import { useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { Lang, UI_TEXT } from '../game/types';

interface EmoteChatBarProps {
  lang: Lang;
  onSend: (text: string) => void;
}

const EMOTES = ['GG', '🔥', '🤣', '🤝', '👑'];

export function EmoteChatBar({ lang, onSend }: EmoteChatBarProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const t = UI_TEXT[lang];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSend(clean);
    setText('');
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-2.5 sm:right-3 bottom-[188px] sm:bottom-[82px] z-20 hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-extrabold text-sky-200 hover:bg-white/15 cursor-pointer pointer-events-auto"
        title={t.emoteBtn}
      >
        <MessageCircle className="w-4 h-4 text-amber-300" />
        <span className="hidden sm:inline">{t.emoteBtn}</span>
      </button>
    );
  }

  return (
    <div className="fixed right-2.5 sm:right-3 bottom-[188px] sm:bottom-[82px] z-25 w-[235px] hud-panel rounded-xl p-2 pointer-events-auto animate-pop-in space-y-1.5">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          {EMOTES.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => onSend(em)}
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-amber-400/30 text-xs font-extrabold text-white cursor-pointer transition-colors"
            >
              {em}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="flex items-center gap-1">
        <input
          type="text"
          maxLength={26}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.chatPlaceholder}
          className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#141033] border border-indigo-400/30 text-xs font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
        />
        <button
          type="submit"
          className="p-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white cursor-pointer shrink-0"
          aria-label="Send"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
