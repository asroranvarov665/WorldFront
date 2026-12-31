import { useEffect, useRef, useState } from 'react';
import { History, Pause, Play, X } from 'lucide-react';
import { Lang, ReplayFrame, UI_TEXT, formatTime } from '../game/types';

interface ReplayModalProps {
  frames: ReplayFrame[];
  lang: Lang;
  onClose: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : '64748b', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function ReplayModal({ frames, lang, onClose }: ReplayModalProps) {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const t = UI_TEXT[lang];

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      setIdx((prev) => {
        if (prev + 1 >= frames.length) {
          setPlaying(false);
          return frames.length - 1;
        }
        return prev + 1;
      });
    }, 240);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frames[idx];
    if (!canvas || !frame) return;
    canvas.width = frame.w;
    canvas.height = frame.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(frame.w, frame.h);
    const d = img.data;
    const rgbCache = new Map<number, [number, number, number]>();
    frame.colors.forEach((hex, ownerId) => {
      rgbCache.set(ownerId, hexToRgb(hex));
    });

    for (let i = 0; i < frame.w * frame.h; i++) {
      const ownerId = frame.data[i];
      const p = i * 4;
      if (ownerId === 0) {
        d[p] = 16;
        d[p + 1] = 40;
        d[p + 2] = 112;
        d[p + 3] = 255;
      } else {
        const rgb = rgbCache.get(ownerId) || [148, 163, 184];
        d[p] = rgb[0];
        d[p + 1] = rgb[1];
        d[p + 2] = rgb[2];
        d[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [frames, idx]);

  const activeFrame = frames[idx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070b28]/78 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[540px] hud-panel rounded-2xl p-4 animate-pop-in space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-amber-300 uppercase">
            <History className="w-4 h-4" />
            {t.replayTitle}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative rounded-xl overflow-hidden border border-indigo-400/35 bg-[#0c1a54] aspect-[2/1]">
          <canvas
            ref={canvasRef}
            className="w-full h-full block"
            style={{ imageRendering: 'pixelated' }}
          />
          {activeFrame && (
            <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#0a1026]/85 border border-amber-400/40 font-mono text-xs font-black text-amber-200 tabular-nums">
              {formatTime(activeFrame.t)}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!playing && idx >= frames.length - 1) setIdx(0);
              setPlaying((p) => !p);
            }}
            className="w-9 h-9 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#1b1236] flex items-center justify-center cursor-pointer shrink-0"
          >
            {playing ? <Pause className="w-4 h-4 fill-[#1b1236]" /> : <Play className="w-4 h-4 fill-[#1b1236]" />}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={idx}
            onChange={(e) => {
              setPlaying(false);
              setIdx(Number(e.target.value));
            }}
            className="flex-1 accent-amber-400 cursor-pointer"
          />
          <span className="text-[11px] font-mono font-bold text-slate-300 tabular-nums shrink-0">
            {idx + 1}/{Math.max(1, frames.length)}
          </span>
        </div>
      </div>
    </div>
  );
}
