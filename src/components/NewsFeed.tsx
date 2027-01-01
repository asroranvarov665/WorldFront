import { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import { Lang, NewsItem, UI_TEXT } from '../game/types';

interface NewsFeedProps {
  items: NewsItem[];
  lang: Lang;
}

export function NewsFeed({ items, lang }: NewsFeedProps) {
  const [open, setOpen] = useState(true);
  const t = UI_TEXT[lang];

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed left-2.5 sm:left-3 bottom-[188px] sm:bottom-[150px] z-20 hud-panel rounded-lg px-2 py-1 flex items-center gap-1.5 text-[10px] font-bold text-amber-200 hover:bg-white/10 cursor-pointer pointer-events-auto"
        title={t.showNews}
      >
        <MessageSquare className="w-3 h-3" />
        <span>{t.news}</span>
      </button>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="fixed left-2.5 sm:left-3 bottom-[190px] sm:bottom-[152px] z-15 flex flex-col gap-1 max-w-[205px] sm:max-w-[290px] pointer-events-auto">
      <div className="flex items-center justify-between px-1">
        <span className="text-[9px] font-bold uppercase tracking-wider text-amber-300/80">
          {t.news}
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          aria-label="Hide news"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
      {items.slice(0, 3).map((item) => (
        <div
          key={item.id}
          className="animate-news-in px-2 py-0.5 rounded bg-[#0e1026]/78 border border-white/10 text-[10px] sm:text-[11px] font-bold truncate shadow"
        >
          <span style={{ color: item.actorColor }}>{item.actorName}</span>{' '}
          {item.kind === 'war' && (
            <>
              <span className="text-rose-400">⚔</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'takeover' && (
            <>
              <span className="text-emerald-300">→</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'ally' && (
            <>
              <span className="text-sky-300">🤝</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'missile' && (
            <>
              <span className="text-orange-400">🚀</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'nuke' && (
            <>
              <span className="text-lime-300">☢</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'airstrike' && (
            <>
              <span className="text-sky-300">✈</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'joint' && (
            <>
              <span className="text-amber-300">🔥</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'trade' && (
            <>
              <span className="text-yellow-300">💰</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'capital' && (
            <>
              <span className="text-amber-300">★</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'rebel' && (
            <>
              <span className="text-rose-300">✊</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'empire' && (
            <span className="text-amber-300">👑</span>
          )}
          {item.kind === 'coalition' && (
            <span className="text-sky-300">🛡</span>
          )}
          {item.kind === 'spy' && (
            <>
              <span className="text-amber-300">🕵</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'para' && (
            <>
              <span className="text-pink-300">🪂</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'sat' && (
            <span className="text-cyan-300">🛰</span>
          )}
          {item.kind === 'treaty' && (
            <>
              <span className="text-emerald-300">📜</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
          {item.kind === 'leader' && (
            <>
              <span className="text-amber-300">👑</span>{' '}
              <span style={{ color: item.targetColor }}>{item.targetName}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
