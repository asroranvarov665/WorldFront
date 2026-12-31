import { useEffect, useRef } from 'react';
import { drawCountryball } from '../game/flags';
import { CountryMood } from '../game/types';

interface FlagBallIconProps {
  iso: string;
  size?: number;
  mood?: CountryMood;
  isKing?: boolean;
  isPlayer?: boolean;
  className?: string;
}

export function FlagBallIcon({
  iso,
  size = 24,
  mood = 'neutral',
  isKing = false,
  isPlayer = false,
  className = '',
}: FlagBallIconProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = Math.ceil(size * 0.36);
    const total = size + pad * 2;
    canvas.width = total * dpr;
    canvas.height = total * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, total, total);
    drawCountryball(ctx, iso, total / 2, total / 2 + size * 0.12, size * 0.44, mood, isKing, isPlayer);
  }, [iso, size, mood, isKing, isPlayer]);

  const pad = Math.ceil(size * 0.36);
  const total = size + pad * 2;
  return (
    <canvas
      ref={ref}
      style={{ width: total, height: total, margin: -pad }}
      className={`shrink-0 pointer-events-none ${className}`}
    />
  );
}
