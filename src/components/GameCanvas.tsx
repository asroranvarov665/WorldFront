import { useEffect, useRef } from 'react';
import { getAvatarDef, getFrameDef, sanitizeAvatarPhoto } from '../game/avatars';
import { GameEngine } from '../game/engine';
import { drawCountryball, drawFlagContent } from '../game/flags';
import { BuildingInstance, formatShort } from '../game/types';
import { GRID_H, GRID_W } from '../game/worldMap';

interface GameCanvasProps {
  engine: GameEngine;
}

export function GameCanvas({ engine }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Cached silhouette canvas for crisp 2.5D continent cliff drop-shadow
    let shadowMapVersion = -1;
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = GRID_W;
    shadowCanvas.height = GRID_H;
    const shadowCtx = shadowCanvas.getContext('2d');
    const avatarImgCache = new Map<string, HTMLImageElement>();

    const getCachedAvatarImg = (src: string): HTMLImageElement | null => {
      const safe = sanitizeAvatarPhoto(src);
      if (!safe) return null;
      let img = avatarImgCache.get(safe);
      if (!img) {
        img = new Image();
        img.src = safe;
        avatarImgCache.set(safe, img);
      }
      return img.complete && img.naturalWidth > 0 ? img : null;
    };

    const ensureShadowMask = () => {
      if (!shadowCtx || shadowMapVersion === engine.mapVersion) return;
      shadowMapVersion = engine.mapVersion;
      const img = shadowCtx.createImageData(GRID_W, GRID_H);
      const d = img.data;
      const mask = engine.mapData.landMask;
      for (let i = 0; i < GRID_W * GRID_H; i++) {
        if (mask[i]) {
          const p = i * 4;
          d[p] = 3;
          d[p + 1] = 8;
          d[p + 2] = 36;
          d[p + 3] = 175;
        }
      }
      shadowCtx.putImageData(img, 0, 0);
    };

    let rafId = 0;
    let lastTime = performance.now();
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resize = () => {
      viewW = canvas.clientWidth || window.innerWidth;
      viewH = canvas.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const getTransform = () => {
      const baseScale = Math.max(viewW / GRID_W, viewH / GRID_H);
      const scale = baseScale * engine.camera.zoom;
      const halfW = viewW / (2 * scale);
      const halfH = viewH / (2 * scale);
      const cx = Math.max(Math.min(engine.camera.cx, GRID_W - halfW * 0.4), halfW * 0.4);
      const cy = Math.max(Math.min(engine.camera.cy, GRID_H - halfH * 0.4), halfH * 0.4);
      return {
        scale,
        offsetX: viewW / 2 - cx * scale,
        offsetY: viewH / 2 - cy * scale,
      };
    };

    const screenToGrid = (sx: number, sy: number) => {
      const t = getTransform();
      return {
        gx: (sx - t.offsetX) / t.scale,
        gy: (sy - t.offsetY) / t.scale,
      };
    };

    let isDragging = false;
    let isDrawingArrow = false;
    let isBrushingLand = false;
    let draftArrow: Array<{ x: number; y: number }> = [];
    let movedDist = 0;
    let lastPx = 0;
    let lastPy = 0;
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;

    const clampTargetCam = () => {
      engine.targetCamera.zoom = Math.max(0.95, Math.min(6.5, engine.targetCamera.zoom));
      engine.targetCamera.cx = Math.max(18, Math.min(GRID_W - 18, engine.targetCamera.cx));
      engine.targetCamera.cy = Math.max(14, Math.min(GRID_H - 14, engine.targetCamera.cy));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) return;
      canvas.setPointerCapture(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1 && engine.phase === 'playing') {
        const rect = canvas.getBoundingClientRect();
        const g = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);

        if (engine.planningMode) {
          isDrawingArrow = true;
          draftArrow = [{ x: g.gx, y: g.gy }];
          movedDist = 999;
          return;
        }
        if (engine.mode === 'sandbox' && engine.sandboxBrush && !engine.activeTool) {
          isBrushingLand = true;
          engine.paintSandboxLand(g.gx, g.gy, 7);
          movedDist = 999;
          return;
        }
      }

      if (activePointers.size === 1) {
        isDragging = true;
        movedDist = 0;
        lastPx = e.clientX;
        lastPy = e.clientY;
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const g = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      engine.hoverGx = Math.floor(g.gx);
      engine.hoverGy = Math.floor(g.gy);
      if (engine.hoverGx >= 0 && engine.hoverGx < GRID_W && engine.hoverGy >= 0 && engine.hoverGy < GRID_H) {
        engine.hoveredNationId = engine.owners[engine.hoverGy * GRID_W + engine.hoverGx];
      } else {
        engine.hoveredNationId = 0;
      }

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (isDrawingArrow && activePointers.size === 1) {
        const last = draftArrow[draftArrow.length - 1];
        if (!last || Math.hypot(g.gx - last.x, g.gy - last.y) >= 3) {
          draftArrow.push({ x: g.gx, y: g.gy });
        }
        return;
      }

      if (isBrushingLand && activePointers.size === 1) {
        engine.paintSandboxLand(g.gx, g.gy, 7);
        return;
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (lastPinchDist > 10) {
          engine.targetCamera.zoom *= d / lastPinchDist;
          clampTargetCam();
        }
        lastPinchDist = d;
        movedDist = 999;
        return;
      }

      if (!isDragging || engine.phase === 'title') return;
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      lastPx = e.clientX;
      lastPy = e.clientY;
      movedDist += Math.hypot(dx, dy);

      if (movedDist > 5) {
        const t = getTransform();
        engine.targetCamera.cx -= dx / t.scale;
        engine.targetCamera.cy -= dy / t.scale;
        engine.camera.cx -= dx / t.scale;
        engine.camera.cy -= dy / t.scale;
        clampTargetCam();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (isDrawingArrow) {
        if (draftArrow.length >= 2) {
          engine.addTacticalArrow(draftArrow);
        }
        draftArrow = [];
        isDrawingArrow = false;
        return;
      }
      if (isBrushingLand) {
        isBrushingLand = false;
        return;
      }
      if (activePointers.size === 0) {
        if (isDragging && movedDist <= 7) {
          const rect = canvas.getBoundingClientRect();
          const g = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
          engine.handleMapClick(g.gx, g.gy, false);
        }
        isDragging = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const g = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      engine.handleMapClick(g.gx, g.gy, true);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (engine.phase === 'title') return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = screenToGrid(sx, sy);

      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      engine.targetCamera.zoom = Math.max(0.95, Math.min(6.5, engine.targetCamera.zoom * factor));

      const baseScale = Math.max(viewW / GRID_W, viewH / GRID_H);
      const nextScale = baseScale * engine.targetCamera.zoom;
      engine.targetCamera.cx = before.gx - (sx - viewW / 2) / nextScale;
      engine.targetCamera.cy = before.gy - (sy - viewH / 2) / nextScale;
      clampTargetCam();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const drawBuildingIcon = (b: BuildingInstance, sx: number, sy: number, r: number, now: number) => {
      const lvl = b.level ?? 1;
      const scaleBoost = 1 + (lvl - 1) * 0.14;
      const br = Math.max(8, Math.min(13.5, r * 1.15)) * scaleBoost;
      const owner = engine.getNationById(b.ownerId);
      const accent = owner?.isPlayer ? '#facc15' : owner?.color || '#94a3b8';
      const isMed = engine.mode === 'medieval';
      const isBlockaded = b.type === 'port' && engine.blockadedPorts.has(b.id);

      ctx.save();
      ctx.translate(sx, sy);

      // Naval blockade pulsing crimson ring around blockaded ports
      if (isBlockaded) {
        const bp = 0.8 + Math.sin(now * 0.01) * 0.2;
        ctx.strokeStyle = `rgba(244, 63, 94, ${bp})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, br * 1.35, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Clean circular shadow badge so building pops sharply off any terrain
      ctx.fillStyle = 'rgba(4, 9, 26, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, br * 0.62, br * 0.86, br * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Solid dark-rimmed emblem plate for crisp legibility at any zoom
      ctx.fillStyle = owner?.isPlayer ? 'rgba(30, 27, 75, 0.9)' : 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = isBlockaded ? '#f43f5e' : lvl >= 2 ? '#fde047' : accent;
      ctx.lineWidth = lvl >= 2 ? 2 : 1.3;
      ctx.beginPath();
      ctx.roundRect(-br * 0.82, -br * 0.78, br * 1.64, br * 1.5, br * 0.34);
      ctx.fill();
      ctx.stroke();

      if (b.type === 'city') {
        if (isMed) {
          // Medieval turquoise-domed citadel (Samarkand/Registan style)
          ctx.fillStyle = '#fef3c7';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1;
          ctx.fillRect(-br * 0.52, -br * 0.1, br * 1.04, br * 0.62);
          ctx.strokeRect(-br * 0.52, -br * 0.1, br * 1.04, br * 0.62);
          // Turquoise dome
          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.arc(0, -br * 0.1, br * 0.36, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Golden finial
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, -br * 0.54, br * 0.1, 0, Math.PI * 2);
          ctx.fill();
          // Arch doorway
          ctx.fillStyle = '#451a03';
          ctx.beginPath();
          ctx.arc(0, br * 0.52, br * 0.18, Math.PI, 0);
          ctx.fill();
        } else {
          // Modern clean glass twin skyscrapers
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.fillRect(-br * 0.48, -br * 0.35, br * 0.42, br * 0.88);
          ctx.strokeRect(-br * 0.48, -br * 0.35, br * 0.42, br * 0.88);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(-br * 0.04, -br * 0.62, br * 0.52, br * 1.15);
          ctx.strokeRect(-br * 0.04, -br * 0.62, br * 0.52, br * 1.15);
          // Crisp lit windows
          ctx.fillStyle = '#fde047';
          for (let row = 0; row < 3; row++) {
            ctx.fillRect(br * 0.08, -br * 0.46 + row * br * 0.3, br * 0.12, br * 0.14);
            ctx.fillRect(br * 0.27, -br * 0.46 + row * br * 0.3, br * 0.12, br * 0.14);
          }
          ctx.fillStyle = '#facc15';
          ctx.fillRect(br * 0.2, -br * 0.78, 1.5, br * 0.18);
        }
      } else if (b.type === 'factory') {
        if (isMed) {
          // Medieval Bazaar / Silk Road Caravanserai pavilion
          ctx.fillStyle = '#fef3c7';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1;
          ctx.fillRect(-br * 0.52, br * 0.04, br * 1.04, br * 0.48);
          ctx.strokeRect(-br * 0.52, br * 0.04, br * 1.04, br * 0.48);
          // Striped red-gold tent roof
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(-br * 0.62, br * 0.04);
          ctx.lineTo(0, -br * 0.52);
          ctx.lineTo(br * 0.62, br * 0.04);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(-br * 0.22, br * 0.04);
          ctx.lineTo(0, -br * 0.52);
          ctx.lineTo(br * 0.22, br * 0.04);
          ctx.closePath();
          ctx.fill();
        } else {
          // Clean modern industrial factory + single neat chimney
          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1;
          ctx.fillRect(-br * 0.52, -br * 0.06, br * 0.76, br * 0.58);
          ctx.strokeRect(-br * 0.52, -br * 0.06, br * 0.76, br * 0.58);
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(-br * 0.4, br * 0.14, br * 0.22, br * 0.24);
          // Single bold chimney
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(br * 0.26, -br * 0.56, br * 0.26, br * 1.08);
          ctx.strokeRect(br * 0.26, -br * 0.56, br * 0.26, br * 1.08);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(br * 0.26, -br * 0.44, br * 0.26, br * 0.14);
          // Multi-puff animated 3D rising factory smoke plume
          for (let s = 0; s < 3; s++) {
            const p = (now * 0.00085 + b.id * 0.4 + s * 0.33) % 1;
            const puffR = br * (0.14 + p * 0.22);
            ctx.fillStyle = `rgba(226, 232, 240, ${(1 - p) * 0.62})`;
            ctx.beginPath();
            ctx.arc(br * 0.4 + p * br * 0.55, -br * 0.62 - p * br * 0.72, puffR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (b.type === 'port') {
        // Crisp anchor + wave emblem for modern & medieval harbor
        ctx.strokeStyle = isMed ? '#fbbf24' : '#38bdf8';
        ctx.lineWidth = Math.max(1.8, br * 0.18);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -br * 0.42);
        ctx.lineTo(0, br * 0.42);
        ctx.moveTo(-br * 0.28, -br * 0.16);
        ctx.lineTo(br * 0.28, -br * 0.16);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, br * 0.08, br * 0.38, 0.25, Math.PI - 0.25);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, -br * 0.46, br * 0.11, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'fort') {
        // Clean crenellated stone bastion keep
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.fillRect(-br * 0.52, -br * 0.24, br * 1.04, br * 0.78);
        ctx.strokeRect(-br * 0.52, -br * 0.24, br * 1.04, br * 0.78);
        // Battlement merlons
        for (const mx of [-0.52, -0.14, 0.24]) {
          ctx.fillRect(br * mx, -br * 0.48, br * 0.28, br * 0.26);
          ctx.strokeRect(br * mx, -br * 0.48, br * 0.28, br * 0.26);
        }
        // Arched wooden gate
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.arc(0, br * 0.54, br * 0.22, Math.PI, 0);
        ctx.fill();
      } else if (b.type === 'sam') {
        if (isMed) {
          // Medieval Wooden Archer Watchtower
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1;
          ctx.fillRect(-br * 0.3, -br * 0.12, br * 0.6, br * 0.66);
          ctx.strokeRect(-br * 0.3, -br * 0.12, br * 0.6, br * 0.66);
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(-br * 0.5, -br * 0.1);
          ctx.lineTo(0, -br * 0.62);
          ctx.lineTo(br * 0.5, -br * 0.1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Clean radar dome + sweep arc
          const sweep = (now * 0.003 + b.id) % (Math.PI * 2);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, br * 0.62, sweep, sweep + 1.0);
          ctx.stroke();
          ctx.fillStyle = '#a78bfa';
          ctx.strokeStyle = '#1e1b4b';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, br * 0.06, br * 0.38, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-br * 0.38, br * 0.06, br * 0.76, br * 0.34);
          ctx.strokeRect(-br * 0.38, br * 0.06, br * 0.76, br * 0.34);
        }
      }

      // Level upgrade golden star pips (Lv 2 & Lv 3)
      if (lvl >= 2) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.font = `900 ${Math.max(8, Math.round(br * 0.58))}px system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const stars = lvl === 3 ? '★★' : '★';
        ctx.strokeText(stars, 0, -br * 0.86);
        ctx.fillText(stars, 0, -br * 0.86);
      }

      ctx.restore();
    };

    const drawMushroomCloud = (sx: number, sy: number, r: number, p: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      // Expanding shockwave ring
      ctx.strokeStyle = `rgba(254, 240, 138, ${Math.max(0, 1 - p * 1.3)})`;
      ctx.lineWidth = Math.max(2, 6 * (1 - p));
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();

      // Stem rising
      const stemH = Math.min(r * 1.05, p * r * 2.2);
      const gradStem = ctx.createLinearGradient(sx, sy, sx, sy - stemH);
      gradStem.addColorStop(0, '#fb923c');
      gradStem.addColorStop(1, '#fef08a');
      ctx.fillStyle = gradStem;
      ctx.beginPath();
      ctx.roundRect(sx - r * 0.18, sy - stemH, r * 0.36, stemH, r * 0.12);
      ctx.fill();

      // Incandescent cap
      const capY = sy - stemH;
      const capGrad = ctx.createRadialGradient(sx, capY - r * 0.1, r * 0.08, sx, capY, r * 0.78);
      capGrad.addColorStop(0, '#ffffff');
      capGrad.addColorStop(0.35, '#fef08a');
      capGrad.addColorStop(0.68, '#f97316');
      capGrad.addColorStop(1, 'rgba(132, 204, 22, 0)');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.ellipse(sx, capY, r * 0.85, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      try {
        engine.update(dt);
      } catch (err) {
        console.error('Game update error:', err);
      }

      ctx.fillStyle = '#0e227e';
      ctx.fillRect(0, 0, viewW, viewH);

      const shake = engine.getScreenShake();
      const shakeX = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const shakeY = shake > 0 ? (Math.random() - 0.5) * shake : 0;

      const t = getTransform();
      const ox = t.offsetX + shakeX;
      const oy = t.offsetY + shakeY;

      ensureShadowMask();

      // Rich subtle ocean sunlight gradient from top-left
      const oceanGrad = ctx.createRadialGradient(
        viewW * 0.28,
        viewH * 0.2,
        Math.min(viewW, viewH) * 0.08,
        viewW * 0.55,
        viewH * 0.55,
        Math.max(viewW, viewH) * 0.9
      );
      oceanGrad.addColorStop(0, '#1840a8');
      oceanGrad.addColorStop(0.55, '#102882');
      oceanGrad.addColorStop(1, '#0a1652');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      // 2.5D Continent Cliff Drop-Shadow beneath crisp map layer
      ctx.imageSmoothingEnabled = false;
      const shOff = Math.max(2.5, Math.min(6, t.scale * 0.85));
      ctx.drawImage(shadowCanvas, ox + shOff, oy + shOff * 1.3, GRID_W * t.scale, GRID_H * t.scale);

      // Crisp nearest-neighbor pixelated world map with sharp borders & bathymetry
      ctx.drawImage(engine.mapCanvas, ox, oy, GRID_W * t.scale, GRID_H * t.scale);
      ctx.imageSmoothingEnabled = true;

      // Soft directional sunlit specular glaze across the top-left of the map
      const sheen = ctx.createLinearGradient(0, 0, viewW, viewH);
      sheen.addColorStop(0, 'rgba(255, 248, 220, 0.06)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1, 'rgba(5, 10, 42, 0.24)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, viewW, viewH);

      // Subtle atmospheric depth vignette (professional map framing)
      const vig = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.36,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.8
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(5, 9, 34, 0.36)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);

      // Warm antique parchment tint in Medieval mode
      if (engine.mode === 'medieval') {
        ctx.fillStyle = 'rgba(180, 130, 58, 0.14)';
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // Soft Night Mode twilight atmosphere (with warm lights painted later)
      if (engine.nightMode) {
        ctx.fillStyle = 'rgba(6, 12, 38, 0.44)';
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // Diagonal Striped Occupation Overlay for recently captured front tiles
      if (engine.occupiedTiles.size > 0 && t.scale >= 1.2) {
        ctx.save();
        ctx.lineWidth = Math.max(1.2, Math.min(2.6, t.scale * 0.35));
        let drawn = 0;
        const maxDraw = 680;
        const step = Math.max(1, Math.floor(engine.occupiedTiles.size / maxDraw));
        let iter = 0;
        for (const [idx, attackerId] of engine.occupiedTiles.entries()) {
          iter++;
          if (iter % step !== 0) continue;
          const gx = idx % GRID_W;
          const gy = (idx / GRID_W) | 0;
          const sx = ox + gx * t.scale;
          const sy = oy + gy * t.scale;
          if (sx < -8 || sx > viewW + 8 || sy < -8 || sy > viewH + 8) continue;
          ctx.strokeStyle = attackerId === engine.playerId ? 'rgba(250, 204, 21, 0.42)' : 'rgba(248, 113, 113, 0.36)';
          ctx.beginPath();
          ctx.moveTo(sx, sy + t.scale);
          ctx.lineTo(sx + t.scale, sy);
          ctx.stroke();
          drawn++;
          if (drawn >= maxDraw) break;
        }
        ctx.restore();
      }

      // Persistent Radiation Fallout Zones
      for (const rz of engine.radiationZones) {
        const sx = ox + rz.x * t.scale;
        const sy = oy + rz.y * t.scale;
        const sr = rz.radius * t.scale;
        const fade = Math.max(0, 1 - rz.life / rz.maxLife);
        const pulse = 0.85 + Math.sin(now * 0.006 + rz.id) * 0.15;
        ctx.save();
        const rGrad = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr * pulse);
        rGrad.addColorStop(0, `rgba(163, 230, 53, ${0.42 * fade})`);
        rGrad.addColorStop(0.65, `rgba(132, 204, 22, ${0.22 * fade})`);
        rGrad.addColorStop(1, 'rgba(132, 204, 22, 0)');
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, sr * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${Math.max(11, Math.round(sr * 0.35))}px system-ui`;
        ctx.globalAlpha = 0.75 * fade;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☢', sx, sy);
        ctx.restore();
      }

      const player = engine.getNationById(engine.playerId);

      // Alliance dashed green links
      if (player && player.alive && player.allies.size > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.78)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        for (const allyId of player.allies.keys()) {
          const ally = engine.getNationById(allyId);
          if (!ally || !ally.alive) continue;
          ctx.beginPath();
          ctx.moveTo(ox + player.centroidX * t.scale, oy + player.centroidY * t.scale);
          ctx.lineTo(ox + ally.centroidX * t.scale, oy + ally.centroidY * t.scale);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Ground particles (boat wakes, smoke)
      for (const p of engine.particles) {
        if (p.kind === 'confetti') continue;
        const sx = ox + p.x * t.scale;
        const sy = oy + p.y * t.scale;
        const ratio = p.life / p.maxLife;
        const a = p.alpha * Math.max(0, 1 - ratio);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, sy, p.size * (p.kind === 'smoke' ? 1 + ratio * 1.4 : 1) * Math.max(0.8, t.scale * 0.38), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Bridges spanning water straits
      for (const br of engine.bridges) {
        const sx = ox + (br.gx + 0.5) * t.scale;
        const sy = oy + (br.gy + 0.5) * t.scale;
        if (sx < -24 || sx > viewW + 24 || sy < -24 || sy > viewH + 24) continue;
        const len = Math.max(8, t.scale * 2.8);
        const w = Math.max(3.6, t.scale * 0.72);
        ctx.save();
        ctx.translate(sx, sy);
        if (!br.horizontal) ctx.rotate(Math.PI / 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
        ctx.fillRect(-len / 2 + 1, -w / 2 + 2.5, len, w);
        ctx.fillStyle = '#d6d3d1';
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-len / 2, -w / 2, len, w);
        ctx.strokeRect(-len / 2, -w / 2, len, w);
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-len / 2, 0);
        ctx.lineTo(len / 2, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Railway Lines & Moving Trains between player cities/factories
      if (engine.trains.length > 0) {
        ctx.save();
        for (const tr of engine.trains) {
          const ax = ox + tr.ax * t.scale;
          const ay = oy + tr.ay * t.scale;
          const bx = ox + tr.bx * t.scale;
          const by = oy + tr.by * t.scale;
          // Track bed & wooden ties
          ctx.strokeStyle = 'rgba(30, 41, 59, 0.75)';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.setLineDash([]);

          // Moving locomotive + railcar
          const tx = ax + (bx - ax) * tr.t;
          const ty = ay + (by - ay) * tr.t;
          if (tx < -24 || tx > viewW + 24 || ty < -24 || ty > viewH + 24) continue;
          const ang = Math.atan2(by - ay, bx - ax) + (tr.dir === -1 ? Math.PI : 0);
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(ang);
          ctx.fillStyle = '#dc2626';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.fillRect(-5, -2.6, 10, 5.2);
          ctx.strokeRect(-5, -2.6, 10, 5.2);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(1, -2, 3, 4);
          ctx.fillStyle = '#475569';
          ctx.fillRect(-13, -2.4, 7, 4.8);
          ctx.strokeRect(-13, -2.4, 7, 4.8);
          ctx.restore();
        }
        ctx.restore();
      }

      // Natural Resource Mines (Oil / Gold / Iron) — clear icons & income labels
      for (const m of engine.resourceNodes) {
        const sx = ox + (m.gx + 0.5) * t.scale;
        const sy = oy + (m.gy + 0.5) * t.scale;
        if (sx < -36 || sx > viewW + 36 || sy < -36 || sy > viewH + 36) continue;
        const mr = Math.max(7.5, Math.min(12.5, t.scale * 1.18));
        const ownerId = engine.owners[m.gy * GRID_W + m.gx];
        const isOwnedByPlayer = ownerId === engine.playerId;
        const strokeCol = m.kind === 'gold' ? '#facc15' : m.kind === 'oil' ? '#38bdf8' : '#e2e8f0';

        ctx.save();
        ctx.translate(sx, sy);
        if (isOwnedByPlayer) {
          const pulse = 0.25 + 0.15 * Math.sin(now * 0.0035 + m.id);
          ctx.fillStyle = m.kind === 'gold'
            ? `rgba(250, 204, 21, ${pulse})`
            : m.kind === 'oil'
              ? `rgba(56, 189, 248, ${pulse})`
              : `rgba(226, 232, 240, ${pulse})`;
          ctx.beginPath();
          ctx.arc(0, 0, mr * 1.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = isOwnedByPlayer ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.78)';
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = isOwnedByPlayer ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = `${Math.round(mr * 1.1)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(m.kind === 'oil' ? '🛢' : m.kind === 'gold' ? '💎' : '⚙️', 0, 1);

        // Show crisp resource tag when zoomed in or owned by the player
        if (t.scale >= 1.15 || isOwnedByPlayer) {
          const label =
            engine.lang === 'uz'
              ? m.kind === 'gold'
                ? 'OLTIN +130'
                : m.kind === 'oil'
                  ? 'NEFT +75'
                  : 'TEMIR +8%'
              : m.kind === 'gold'
                ? 'GOLD +130'
                : m.kind === 'oil'
                  ? 'OIL +75'
                  : 'IRON +8%';
          ctx.font = '800 9px system-ui, sans-serif';
          const tw = ctx.measureText(label).width + 6;
          ctx.fillStyle = 'rgba(10, 14, 40, 0.85)';
          ctx.beginPath();
          ctx.roundRect(-tw / 2, mr + 2, tw, 12, 3);
          ctx.fill();
          ctx.fillStyle = strokeCol;
          ctx.fillText(label, 0, mr + 8.5);
        }
        ctx.restore();
      }

      // #5 Strategic Chokepoints (Bosphorus, Suez, Panama, Malacca)
      if (engine.mapId === 'world') {
        const chokepoints = [
          { label: engine.lang === 'uz' ? 'BOSFOR +180' : 'BOSPHORUS +180', gx: 372, gy: 87 },
          { label: engine.lang === 'uz' ? 'SUVAYSH +190' : 'SUEZ +190', gx: 378, gy: 106 },
          { label: engine.lang === 'uz' ? 'PANAMA +170' : 'PANAMA +170', gx: 178, gy: 144 },
          { label: engine.lang === 'uz' ? 'MALAKKA +185' : 'MALACCA +185', gx: 500, gy: 155 },
        ];
        const pulse = 0.72 + Math.sin(now * 0.004) * 0.25;
        for (const cp of chokepoints) {
          const sx = ox + cp.gx * t.scale;
          const sy = oy + cp.gy * t.scale;
          if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) continue;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.strokeStyle = `rgba(45, 212, 191, ${pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(7, 4.5 * t.scale), 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(13, 148, 136, 0.9)';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(4.5, 3 * t.scale), 0, Math.PI * 2);
          ctx.fill();

          if (t.scale >= 0.95) {
            ctx.font = '900 8.5px system-ui, sans-serif';
            const tw = ctx.measureText(cp.label).width + 8;
            ctx.fillStyle = 'rgba(8, 22, 42, 0.88)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2, -Math.max(19, 14 + t.scale * 2), tw, 12, 4);
            ctx.fill();
            ctx.fillStyle = '#5eead4';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cp.label, 0, -Math.max(13, 8 + t.scale * 2));
          }
          ctx.restore();
        }
      }

      // Subtle golden dashed Trade Route Paths for player convoys
      for (const c of engine.tradeConvoys) {
        if (c.ownerId !== engine.playerId && c.partnerId !== engine.playerId && engine.camera.zoom < 1.7) continue;
        ctx.save();
        ctx.strokeStyle = c.kind === 'cargo_ship' ? 'rgba(250, 204, 21, 0.42)' : 'rgba(253, 224, 71, 0.38)';
        ctx.lineWidth = c.ownerId === engine.playerId || c.partnerId === engine.playerId ? 1.8 : 1.1;
        ctx.setLineDash([5, 6]);
        ctx.lineDashOffset = -(now * 0.02);
        ctx.beginPath();
        ctx.moveTo(ox + c.startX * t.scale, oy + c.startY * t.scale);
        ctx.lineTo(ox + c.targetX * t.scale, oy + c.targetY * t.scale);
        ctx.stroke();
        ctx.restore();
      }

      // Placed Clean Architectural Buildings (zoom-filtered to avoid clutter!)
      const bRad = Math.max(6, Math.min(11.5, t.scale * 1.28));
      for (const b of engine.buildings) {
        if (b.ownerId !== engine.playerId && engine.camera.zoom < 1.3) continue;
        const sx = ox + (b.gx + 0.5) * t.scale;
        const sy = oy + (b.gy + 0.5) * t.scale;
        if (sx < -28 || sx > viewW + 28 || sy < -28 || sy > viewH + 28) continue;

        // Warm golden night light pool (lightweight double circle, zero gradient allocation)
        if (engine.nightMode && (b.type === 'city' || b.type === 'factory' || b.type === 'port')) {
          const glowR = bRad * (b.type === 'city' ? 3.8 : 2.8);
          ctx.fillStyle = b.type === 'port' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(253, 224, 71, 0.14)';
          ctx.beginPath();
          ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = b.type === 'port' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(253, 224, 71, 0.28)';
          ctx.beginPath();
          ctx.arc(sx, sy, glowR * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle animated patrol wave / beacon near ports
        if (b.type === 'port') {
          const ang = now * 0.0011 + b.id * 1.7;
          const boatX = sx + Math.cos(ang) * (bRad * 1.75);
          const boatY = sy + Math.sin(ang) * (bRad * 1.15);
          ctx.save();
          ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
          ctx.beginPath();
          ctx.arc(boatX, boatY, Math.max(1.8, bRad * 0.18), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        drawBuildingIcon(b, sx, sy, bRad, now);
      }

      // Golden Vassal tether links
      if (player && player.alive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        for (const n of engine.nations) {
          if (!n.alive || n.vassalOf !== player.id) continue;
          ctx.beginPath();
          ctx.moveTo(ox + player.centroidX * t.scale, oy + player.centroidY * t.scale);
          ctx.lineTo(ox + n.centroidX * t.scale, oy + n.centroidY * t.scale);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Outlined bold Country Names (A4 anti-clutter zoom filtering!)
      const ranked = engine.getRankedNations();
      const kingId = ranked[0]?.id ?? 0;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const n of ranked) {
        const sx = ox + n.centroidX * t.scale;
        const syRaw = oy + n.centroidY * t.scale;
        if (sx < -120 || sx > viewW + 120 || syRaw < -50 || syRaw > viewH + 50) continue;
        const screenTiles = n.tiles * t.scale * t.scale;
        const isFeatured = n.isPlayer || n.iso === '795' || n.iso === '860';
        const minArea = engine.camera.zoom >= 2.1 ? 680 : 1450;
        if (screenTiles < minArea && !isFeatured) continue;
        const sy = syRaw + Math.min(34, Math.max(17, Math.sqrt(screenTiles) * 0.19));

        const name = (engine.lang === 'uz' ? n.nameUz : n.name).toUpperCase();
        const fontSize = Math.round(Math.max(10, Math.min(22, Math.sqrt(screenTiles) * 0.125)));
        ctx.font = `900 ${fontSize}px Outfit, system-ui, sans-serif`;
        ctx.lineWidth = Math.max(3, fontSize * 0.28);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(8, 12, 34, 0.92)';
        ctx.fillStyle = n.isPlayer ? '#fef08a' : n.vassalOf === engine.playerId ? '#86efac' : 'rgba(255, 255, 255, 0.96)';
        ctx.strokeText(name, sx, sy + 2);
        ctx.fillText(name, sx, sy + 2);
      }

      // Capital Star Badges (clean zoom gating + golden halo G4)
      if (engine.camera.zoom >= 1.65) {
        for (const n of ranked) {
          if (!n.capitalAlive || n.capitalX === undefined || n.capitalY === undefined) continue;
          const screenTiles = n.tiles * t.scale * t.scale;
          if (screenTiles < 1600 && !n.isPlayer && engine.camera.zoom < 2.6) continue;
          const cx = ox + n.capitalX * t.scale;
          const cy = oy + n.capitalY * t.scale;
          if (cx < -60 || cx > viewW + 60 || cy < -40 || cy > viewH + 40) continue;

          // Subtle golden capital aura ring on map
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(6, t.scale * 1.4), 0, Math.PI * 2);
          ctx.stroke();

          const label = `★ ${n.capitalName || ''}`.trim();
          ctx.font = '800 9px Outfit, system-ui, sans-serif';
          const tw = ctx.measureText(label).width;
          const pw = tw + 10;
          const ph = 14;
          const py = cy - Math.max(18, Math.min(26, t.scale * 2.2));
          ctx.fillStyle = n.isPlayer ? 'rgba(66, 32, 6, 0.92)' : 'rgba(15, 23, 42, 0.86)';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(cx - pw / 2, py - ph / 2, pw, ph, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.fillText(label, cx, py + 0.5);
        }
      }
      ctx.restore();

      // Armored Battle Tanks (Modern) OR Armored Cavalry Horsemen (Medieval!)
      for (const tk of engine.tanks) {
        const owner = engine.getNationById(tk.ownerId);
        if (!owner) continue;
        const sx = ox + tk.x * t.scale;
        const sy = oy + tk.y * t.scale;
        const sz = Math.max(7, Math.min(13.5, t.scale * 1.3));
        if (engine.mode === 'medieval') {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.strokeStyle = owner.isPlayer ? '#facc15' : owner.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = `${Math.round(sz * 1.35)}px system-ui`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🐎', 0, 1);
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tk.angle);
        // Offset soft drop shadow
        ctx.fillStyle = 'rgba(4, 8, 24, 0.45)';
        ctx.beginPath();
        ctx.roundRect(-sz * 1.02 + 2, -sz * 0.72 + 3, sz * 2.1, sz * 1.44, 3);
        ctx.fill();
        // Heavy armored treads with ribbed wheels
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = '#030712';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-sz * 1.06, -sz * 0.78, sz * 2.12, sz * 0.36, 2);
        ctx.roundRect(-sz * 1.06, sz * 0.42, sz * 2.12, sz * 0.36, 2);
        ctx.fill();
        ctx.stroke();
        // Sloped armored hull (2-tone bevel)
        const hullCol = owner.isPlayer ? '#65a30d' : owner.color;
        ctx.fillStyle = hullCol;
        ctx.beginPath();
        ctx.roundRect(-sz * 0.92, -sz * 0.5, sz * 1.84, sz, 3);
        ctx.fill();
        ctx.stroke();
        // Sunlit top reactive armor plate
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(-sz * 0.74, -sz * 0.42, sz * 1.48, sz * 0.32);
        // Shaded bottom bevel
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(-sz * 0.74, sz * 0.14, sz * 1.48, sz * 0.28);
        // Long cannon barrel with muzzle brake
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(sz * 0.05, -sz * 0.12, sz * 1.5, sz * 0.24);
        ctx.strokeRect(sz * 0.05, -sz * 0.12, sz * 1.5, sz * 0.24);
        ctx.fillStyle = '#475569';
        ctx.fillRect(sz * 1.38, -sz * 0.18, sz * 0.24, sz * 0.36);
        // Rounded beveled turret
        const tGrad = ctx.createRadialGradient(-sz * 0.12, -sz * 0.15, sz * 0.05, 0, 0, sz * 0.5);
        tGrad.addColorStop(0, '#f1f5f9');
        tGrad.addColorStop(0.5, hullCol);
        tGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.ellipse(-sz * 0.06, 0, sz * 0.46, sz * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Whip antenna
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.4, -sz * 0.2);
        ctx.lineTo(-sz * 0.9, -sz * 0.55);
        ctx.stroke();
        ctx.restore();
      }

      // Golden Trade Convoys (Cargo Ships & Land Caravan Trucks)
      for (const c of engine.tradeConvoys) {
        const sx = ox + c.x * t.scale;
        const sy = oy + c.y * t.scale;
        if (sx < -24 || sx > viewW + 24 || sy < -24 || sy > viewH + 24) continue;
        const sz = Math.max(6, Math.min(11.5, t.scale * 1.15));
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(c.angle);

        if (c.kind === 'cargo_ship') {
          // Soft shadow on water
          ctx.fillStyle = 'rgba(4, 9, 28, 0.38)';
          ctx.beginPath();
          ctx.ellipse(0, 3, sz * 1.25, sz * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          // Hull
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(-sz * 1.15, -sz * 0.42);
          ctx.lineTo(sz * 0.8, -sz * 0.42);
          ctx.lineTo(sz * 1.25, 0);
          ctx.lineTo(sz * 0.8, sz * 0.42);
          ctx.lineTo(-sz * 1.15, sz * 0.42);
          ctx.closePath();
          ctx.fill();
          // Golden & coral cargo containers
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-sz * 0.72, -sz * 0.28, sz * 0.46, sz * 0.56);
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(-sz * 0.2, -sz * 0.28, sz * 0.42, sz * 0.56);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sz * 0.28, -sz * 0.26, sz * 0.32, sz * 0.52);
          // White bridge superstructure
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-sz * 1.05, -sz * 0.24, sz * 0.28, sz * 0.48);
        } else {
          // Land Trade Caravan Truck (golden trailer + cab)
          ctx.fillStyle = 'rgba(4, 8, 24, 0.42)';
          ctx.fillRect(-sz * 0.9 + 1.5, -sz * 0.38 + 2.5, sz * 1.85, sz * 0.76);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.1;
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-sz * 0.9, -sz * 0.38, sz * 1.2, sz * 0.76);
          ctx.strokeRect(-sz * 0.9, -sz * 0.38, sz * 1.2, sz * 0.76);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(-sz * 0.82, -sz * 0.3, sz * 1.0, sz * 0.24);
          // Cab
          ctx.fillStyle = '#f97316';
          ctx.fillRect(sz * 0.32, -sz * 0.32, sz * 0.52, sz * 0.64);
          ctx.strokeRect(sz * 0.32, -sz * 0.32, sz * 0.52, sz * 0.64);
          // Windshield
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(sz * 0.58, -sz * 0.22, sz * 0.18, sz * 0.44);
        }
        ctx.restore();
      }

      // 2.5D Naval Boats & Battleships
      for (const b of engine.boats) {
        const owner = engine.getNationById(b.ownerId);
        if (!owner) continue;
        const sx = ox + b.x * t.scale;
        const sy = oy + b.y * t.scale;
        const size = Math.max(7.5, Math.min(14.5, t.scale * 1.5));
        ctx.save();
        ctx.translate(sx, sy);
        // Water shadow
        ctx.fillStyle = 'rgba(4, 9, 28, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, size * 0.48, size * 1.15, size * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        // Stealth Submarine rendering (fully revealed during Satellite Recon!)
        if (b.kind === 'submarine') {
          const revealed = engine.satelliteTimer > 0;
          const cloaked = (b.stealthTimer ?? 0) <= 0 && !revealed;
          ctx.save();
          ctx.globalAlpha = cloaked ? 0.5 : 0.98;
          // Sonar ping ring when submerged (or bright cyan lock ring when revealed by Satellite)
          const ping = (now * 0.0014 + b.id) % 1;
          ctx.strokeStyle = revealed
            ? `rgba(103, 232, 249, 0.9)`
            : `rgba(34, 211, 238, ${(1 - ping) * 0.65})`;
          ctx.lineWidth = revealed ? 2.1 : 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, size * (0.9 + ping * 1.3), size * (0.42 + ping * 0.6), 0, 0, Math.PI * 2);
          ctx.stroke();
          // Torpedo-shaped dark hull
          ctx.fillStyle = '#0e7490';
          ctx.strokeStyle = '#083344';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, size * 1.2, size * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Conning tower & periscope
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(-size * 0.25, -size * 0.42, size * 0.45, size * 0.32);
          ctx.fillRect(-size * 0.06, -size * 0.68, size * 0.1, size * 0.28);
          // Mini owner dot
          drawFlagContent(ctx, owner.iso, 0, -size * 0.92, size * 0.38);
          ctx.restore();
          ctx.restore();
          continue;
        }

        // Hull silhouette
        ctx.fillStyle = b.kind === 'warship' ? '#1e293b' : '#cbd5e1';
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-size * 1.05, -size * 0.05);
        ctx.lineTo(size * 0.88, -size * 0.36);
        ctx.lineTo(size * 1.25, 0);
        ctx.lineTo(size * 0.92, size * 0.45);
        ctx.lineTo(-size * 0.85, size * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (b.kind === 'warship') {
          if (engine.mode === 'medieval') {
            // Medieval Wooden War Galleon with billowing cream sail!
            ctx.fillStyle = '#78350f';
            ctx.strokeStyle = '#451a03';
            ctx.beginPath();
            ctx.moveTo(-size * 1.05, -size * 0.1);
            ctx.lineTo(size * 1.15, -size * 0.1);
            ctx.lineTo(size * 0.85, size * 0.48);
            ctx.lineTo(-size * 0.85, size * 0.48);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.moveTo(-size * 0.1, -size * 0.92);
            ctx.quadraticCurveTo(size * 0.58, -size * 0.48, -size * 0.1, -size * 0.08);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Stepped battleship superstructure + twin cannons
            ctx.fillStyle = '#475569';
            ctx.fillRect(-size * 0.45, -size * 0.48, size * 0.72, size * 0.48);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-size * 0.22, -size * 0.78, size * 0.36, size * 0.3);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(size * 0.25, -size * 0.2, size * 0.65, size * 0.12);
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(-size * 0.58, -size * 0.26, size * 0.14, size * 0.14);
          }
        }

        drawFlagContent(ctx, owner.iso, 0, -size * 0.82, size * 0.46);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -size * 0.82, size * 0.46, 0, Math.PI * 2);
        ctx.stroke();

        if (b.kind === 'transport') {
          ctx.font = '800 9px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.6;
          ctx.strokeText(formatShort(b.troops), 0, size * 1.45);
          ctx.fillText(formatShort(b.troops), 0, size * 1.45);
        }
        ctx.restore();
      }

      // Active Frontline Clash Tokens
      for (const w of engine.waves) {
        if (w.troops < 1500) continue;
        const a = engine.getNationById(w.attackerId);
        if (!a) continue;
        const sx = ox + w.frontX * t.scale;
        const sy = oy + w.frontY * t.scale;
        if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) continue;
        const pulse = 1 + Math.sin(now * 0.015 + w.id) * 0.14;
        const rr = Math.max(5.5, Math.min(9.5, t.scale * 1.05)) * pulse;
        ctx.save();
        drawFlagContent(ctx, a.iso, sx, sy, rr);
        ctx.strokeStyle = a.isPlayer ? '#facc15' : '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Medieval / Planned Pincer Marching Armies moving along arrows
      for (const army of engine.marchingArmies) {
        const owner = engine.getNationById(army.ownerId);
        if (!owner) continue;
        const sx = ox + army.x * t.scale;
        const sy = oy + army.y * t.scale;
        if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) continue;
        const r = Math.max(9.5, Math.min(15, t.scale * 1.35));
        ctx.save();
        ctx.translate(sx, sy);
        // Marching trail ring
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
        ctx.fill();
        drawFlagContent(ctx, owner.iso, 0, 0, r);
        ctx.strokeStyle = army.color || '#facc15';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        // Label badge above marching division
        ctx.font = '900 9px Outfit, system-ui, sans-serif';
        const tw = ctx.measureText(army.label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(-tw / 2 - 4, -r - 15, tw + 8, 12, 4);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(army.label, 0, -r - 9);
        ctx.restore();
      }

      // Crossed-Sword Clash Markers (⚔)
      for (const cm of engine.clashMarkers) {
        const sx = ox + cm.x * t.scale;
        const sy = oy + cm.y * t.scale;
        const p = cm.life / cm.maxLife;
        const alpha = Math.max(0, 1 - p);
        const pop = 0.85 + Math.sin(now * 0.025) * 0.14;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sx, sy);
        ctx.scale(pop, pop);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('⚔', 0, 0.5);
        ctx.restore();
      }

      // Expressive Countryballs + Hats/Skins + Troop Pill (viewport-aware!)
      const visibleBalls = ranked.filter((n) => {
        const sx = ox + n.centroidX * t.scale;
        const sy = oy + n.centroidY * t.scale;
        if (sx < -60 || sx > viewW + 60 || sy < -60 || sy > viewH + 60) return false;
        const screenTiles = n.tiles * t.scale * t.scale;
        if (n.isPlayer || n.id === kingId || n.iso === '795' || n.iso === '860') return true;
        return screenTiles >= (engine.camera.zoom > 1.8 ? 220 : 620);
      });
      const toDraw = visibleBalls.slice(0, 48);
      if (player && player.alive && !toDraw.includes(player)) toDraw.push(player);

      for (let i = toDraw.length - 1; i >= 0; i--) {
        const n = toDraw[i];
        const sx = ox + n.centroidX * t.scale;
        const sy = oy + n.centroidY * t.scale;
        const screenTiles = n.tiles * t.scale * t.scale;

        const isKing = n.id === kingId;
        const bob = Math.sin(now * 0.0038 + n.id * 1.3) * 1.8;
        const battleShake = n.mood === 'angry' ? Math.sin(now * 0.032 + n.id) * 1.4 : 0;
        const ballR = Math.max(
          n.isPlayer ? 16 : 11,
          Math.min(isKing ? 30 : 25, Math.sqrt(screenTiles) * 0.24)
        );

        // Lightweight crimson battle halo behind Countryballs actively fighting (no gradient allocation)
        if (n.mood === 'angry') {
          const pulse = 0.22 + Math.sin(now * 0.012 + n.id) * 0.1;
          ctx.fillStyle = `rgba(251, 113, 133, ${pulse})`;
          ctx.beginPath();
          ctx.arc(sx, sy + bob, ballR * 1.42, 0, Math.PI * 2);
          ctx.fill();
        }
        const drawSx = sx + battleShake;

        const customAvatar = engine.nationAvatars.get(n.iso);
        if (customAvatar) {
          const ax = drawSx;
          const ay = sy - ballR * 0.2 + bob;
          const frame = getFrameDef(customAvatar.frame);
          const def = getAvatarDef(customAvatar.avatarId);
          const cachedImg = customAvatar.avatarPhoto ? getCachedAvatarImg(customAvatar.avatarPhoto) : null;

          ctx.save();
          if (frame.glowColor) {
            ctx.shadowColor = frame.glowColor;
            ctx.shadowBlur = 10;
          }
          ctx.beginPath();
          ctx.arc(ax, ay, ballR, 0, Math.PI * 2);
          ctx.closePath();
          ctx.save();
          ctx.clip();
          if (cachedImg) {
            ctx.drawImage(cachedImg, ax - ballR, ay - ballR, ballR * 2, ballR * 2);
          } else {
            const g = ctx.createLinearGradient(ax - ballR, ay - ballR, ax + ballR, ay + ballR);
            g.addColorStop(0, def.bgFrom);
            g.addColorStop(1, def.bgTo);
            ctx.fillStyle = g;
            ctx.fillRect(ax - ballR, ay - ballR, ballR * 2, ballR * 2);
            ctx.font = `${Math.round(ballR * 1.05)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(def.emoji, ax, ay + 1);
          }
          ctx.restore();

          // Frame ring (gold/diamond/fire or nation flag color)
          ctx.lineWidth = n.isPlayer ? 3.2 : 2.5;
          ctx.strokeStyle =
            customAvatar.frame === 'fire'
              ? '#fb923c'
              : customAvatar.frame === 'diamond'
                ? '#22d3ee'
                : customAvatar.frame === 'gold'
                  ? '#fde047'
                  : customAvatar.frame === 'bronze'
                    ? '#d97706'
                    : n.isPlayer
                      ? '#fde047'
                      : n.color;
          ctx.beginPath();
          ctx.arc(ax, ay, ballR, 0, Math.PI * 2);
          ctx.stroke();

          if (n.shieldTimer > 0) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ax, ay, ballR + 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (isKing) {
            ctx.font = `${Math.round(ballR * 0.72)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('👑', ax, ay - ballR * 0.85);
          }
          ctx.restore();
        } else {
          drawCountryball(
            ctx,
            n.iso,
            drawSx,
            sy - ballR * 0.2 + bob,
            ballR,
            n.mood,
            isKing,
            n.isPlayer,
            n.shieldTimer > 0,
            n.isPlayer ? engine.equippedHat : '',
            n.isPlayer ? engine.equippedAura : ''
          );
        }

        if (ballR >= 12 || n.isPlayer) {
          const txt = formatShort(n.troops);
          const fontSize = Math.max(10, Math.min(13, Math.round(ballR * 0.54)));
          ctx.font = `800 ${fontSize}px JetBrains Mono, monospace`;
          const tw = ctx.measureText(txt).width;
          const pw = tw + 14;
          const ph = fontSize + 6;
          const px = sx - pw / 2;
          const py = sy + ballR * 0.8 + bob;

          ctx.fillStyle = n.isPlayer ? 'rgba(28, 20, 68, 0.94)' : 'rgba(13, 20, 48, 0.88)';
          ctx.strokeStyle = n.isPlayer ? '#facc15' : 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = n.isPlayer ? 2 : 1.2;
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, ph / 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = n.isPlayer ? '#fef08a' : '#f8fafc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, sx, py + ph / 2 + 0.5);
        }
      }

      // Stealth Fighter Jets (Modern) OR Flaming Catapult Siege Volleys (Medieval!)
      for (const j of engine.jets) {
        const sx = ox + j.x * t.scale;
        const sy = oy + j.y * t.scale;
        const sz = Math.max(9.5, Math.min(17.5, t.scale * 1.62));
        if (engine.mode === 'medieval') {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = `${Math.round(sz * 1.1)}px system-ui`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🔥', 0, 0);
          ctx.restore();
          continue;
        }
        // Soft offset ground shadow
        ctx.save();
        ctx.translate(sx + 12, sy + 18);
        ctx.rotate(j.angle);
        ctx.fillStyle = 'rgba(4, 8, 28, 0.3)';
        ctx.beginPath();
        ctx.moveTo(sz * 1.15, 0);
        ctx.lineTo(-sz * 0.5, -sz);
        ctx.lineTo(-sz * 0.9, 0);
        ctx.lineTo(-sz * 0.5, sz);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Jet fuselage + swept shaded wings + dual afterburners
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(j.angle);
        const flicker = 0.85 + Math.sin(now * 0.05 + j.id) * 0.25;
        // Dual cyan/orange afterburner plumes
        for (const ey of [-sz * 0.14, sz * 0.14]) {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.ellipse(-sz * 0.9, ey, sz * 0.42 * flicker, sz * 0.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7dd3fc';
          ctx.beginPath();
          ctx.ellipse(-sz * 0.78, ey, sz * 0.24 * flicker, sz * 0.07, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Wing top (lit slate) & bottom (shaded steel)
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sz * 1.2, 0);
        ctx.lineTo(sz * 0.25, -sz * 0.22);
        ctx.lineTo(-sz * 0.45, -sz * 1.02);
        ctx.lineTo(-sz * 0.76, -sz * 0.92);
        ctx.lineTo(-sz * 0.58, -sz * 0.26);
        ctx.lineTo(-sz * 0.82, -sz * 0.2);
        ctx.lineTo(-sz * 0.7, 0);
        ctx.lineTo(-sz * 0.82, sz * 0.2);
        ctx.lineTo(-sz * 0.58, sz * 0.26);
        ctx.lineTo(-sz * 0.76, sz * 0.92);
        ctx.lineTo(-sz * 0.45, sz * 1.02);
        ctx.lineTo(sz * 0.25, sz * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Shaded starboard wing accent
        ctx.fillStyle = 'rgba(71, 85, 105, 0.35)';
        ctx.beginPath();
        ctx.moveTo(sz * 1.12, 0);
        ctx.lineTo(sz * 0.24, sz * 0.2);
        ctx.lineTo(-sz * 0.45, sz * 0.96);
        ctx.lineTo(-sz * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        // Glossy cockpit canopy
        const cGrad = ctx.createLinearGradient(0, -sz * 0.14, 0, sz * 0.14);
        cGrad.addColorStop(0, '#bae6fd');
        cGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(sz * 0.32, 0, sz * 0.28, sz * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Paratrooper Transport Planes & Falling Chutes
      for (const drop of engine.paratroopers) {
        const owner = engine.getNationById(drop.ownerId);
        if (!owner) continue;
        if (!drop.dropped) {
          const px = drop.startX + (drop.targetX - drop.startX) * drop.progress;
          const py = drop.startY + (drop.targetY - drop.startY) * drop.progress;
          const ang = Math.atan2(drop.targetY - drop.startY, drop.targetX - drop.startX);
          const sx = ox + px * t.scale;
          const sy = oy + py * t.scale;
          const sz = Math.max(10, Math.min(18, t.scale * 1.65));
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang);
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.4;
          ctx.fillRect(-sz * 0.9, -sz * 0.18, sz * 1.8, sz * 0.36);
          ctx.strokeRect(-sz * 0.9, -sz * 0.18, sz * 1.8, sz * 0.36);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-sz * 0.15, -sz * 0.95, sz * 0.42, sz * 1.9);
          ctx.strokeRect(-sz * 0.15, -sz * 0.95, sz * 0.42, sz * 1.9);
          ctx.restore();
        } else {
          const tx = ox + drop.targetX * t.scale;
          const ty = oy + drop.targetY * t.scale;
          const drift = Math.max(0, drop.chuteLife / 1.8);
          for (let k = -1; k <= 1; k++) {
            const cx = tx + k * 11 + Math.sin(now * 0.008 + k) * 4;
            const cy = ty - drift * 26 - Math.abs(k) * 5;
            ctx.save();
            ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx - 5, cy - 6);
            ctx.lineTo(cx, cy + 2);
            ctx.lineTo(cx + 5, cy - 6);
            ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(cx, cy - 6, 6, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = owner.color;
            ctx.beginPath();
            ctx.arc(cx, cy + 3, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Fast Artillery / Tank Shell Tracers
      for (const tr of engine.shellTracers) {
        const a = Math.max(0, 1 - tr.life / tr.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ox + tr.x1 * t.scale, oy + tr.y1 * t.scale);
        ctx.lineTo(ox + tr.x2 * t.scale, oy + tr.y2 * t.scale);
        ctx.stroke();
        ctx.restore();
      }

      // Satellite Recon Sweeping Ring Overlay
      if (engine.satelliteTimer > 0) {
        const sweep = (now * 0.0018) % (Math.PI * 2);
        const rMax = Math.hypot(viewW, viewH) * 0.55;
        ctx.save();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(viewW / 2, viewH / 2, ((now * 0.16) % rMax), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(viewW / 2, viewH / 2);
        ctx.lineTo(viewW / 2 + Math.cos(sweep) * rMax, viewH / 2 + Math.sin(sweep) * rMax);
        ctx.stroke();
        ctx.restore();
      }

      // Ballistic Missiles & Nukes
      for (const m of engine.missiles) {
        const p = m.progress;
        const sx = ox + (m.startX + (m.targetX - m.startX) * p) * t.scale;
        const syLinear = oy + (m.startY + (m.targetY - m.startY) * p) * t.scale;
        const arcH = Math.min(180, Math.hypot(m.targetX - m.startX, m.targetY - m.startY) * t.scale * 0.48);
        const sy = syLinear - Math.sin(p * Math.PI) * arcH;
        const isNuke = m.kind === 'nuke';

        ctx.save();
        ctx.strokeStyle = isNuke ? 'rgba(163, 230, 53, 0.8)' : 'rgba(251, 113, 133, 0.65)';
        ctx.lineWidth = isNuke ? 2.8 : 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(ox + m.startX * t.scale, oy + m.startY * t.scale);
        ctx.quadraticCurveTo(
          ox + ((m.startX + m.targetX) / 2) * t.scale,
          oy + ((m.startY + m.targetY) / 2) * t.scale - arcH,
          ox + m.targetX * t.scale,
          oy + m.targetY * t.scale
        );
        ctx.stroke();
        ctx.restore();

        // Target warning reticle on ground for Nuke
        if (isNuke) {
          ctx.save();
          ctx.strokeStyle = 'rgba(163, 230, 53, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ox + m.targetX * t.scale, oy + m.targetY * t.scale, 10 * t.scale * (0.7 + (p % 0.3)), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 3D Ground Shadow tracking straight below the arcing ballistic missile
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
        ctx.beginPath();
        ctx.ellipse(sx, syLinear + 3, isNuke ? 7 : 5, isNuke ? 3 : 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Lightweight concentric missile glow (replaces expensive mobile shadowBlur)
        ctx.save();
        ctx.fillStyle = isNuke ? 'rgba(163, 230, 53, 0.28)' : 'rgba(251, 113, 133, 0.3)';
        ctx.beginPath();
        ctx.arc(sx, sy, isNuke ? 14 : 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isNuke ? '#a3e635' : '#fef08a';
        ctx.beginPath();
        ctx.arc(sx, sy, isNuke ? 8 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isNuke ? '#14532d' : '#ef4444';
        ctx.beginPath();
        ctx.arc(sx, sy, isNuke ? 4.4 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Explosions, Mushroom Clouds, Shields, and Skull Pops
      for (const e of engine.explosions) {
        const sx = ox + e.x * t.scale;
        const sy = oy + e.y * t.scale;
        const p = e.life / e.maxLife;
        const alpha = Math.max(0, 1 - p);
        const sr = e.radius * t.scale;

        if (e.kind === 'nuke') {
          drawMushroomCloud(sx, sy, sr, p, alpha);
          continue;
        }

        ctx.save();
        if (e.kind === 'skull') {
          ctx.globalAlpha = alpha;
          ctx.font = `${Math.round(18 + p * 12)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('☠', sx, sy - p * 18);
        } else if (e.kind === 'shield') {
          ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const grad = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
          if (e.kind === 'intercept') {
            grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
            grad.addColorStop(0.45, `rgba(167, 139, 250, ${alpha * 0.9})`);
            grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          } else {
            grad.addColorStop(0, `rgba(255, 251, 190, ${alpha})`);
            grad.addColorStop(0.42, `rgba(255, 118, 40, ${alpha * 0.95})`);
            grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Soft 3D Drifting Atmospheric Clouds + Ground Shadows
      ctx.save();
      for (let ci = 0; ci < 6; ci++) {
        const speed = 0.008 + (ci % 3) * 0.004;
        const cw = 90 + (ci % 3) * 48;
        const ch = 28 + (ci % 2) * 14;
        const cx = ((now * speed + ci * 240) % (viewW + cw * 2)) - cw;
        const cy = (viewH * (0.14 + (ci * 0.13) % 0.72));
        // Shadow beneath cloud
        ctx.fillStyle = engine.nightMode ? 'rgba(0, 0, 0, 0.05)' : 'rgba(5, 10, 38, 0.06)';
        ctx.beginPath();
        ctx.ellipse(cx + 14, cy + 20, cw * 0.5, ch * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sunlit soft cloud puff cluster
        ctx.fillStyle = engine.nightMode ? 'rgba(148, 163, 184, 0.045)' : 'rgba(255, 255, 255, 0.075)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw * 0.46, ch * 0.45, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - cw * 0.22, cy + 3, cw * 0.3, ch * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + cw * 0.24, cy + 4, cw * 0.32, ch * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Celebratory Confetti Particles
      for (const p of engine.particles) {
        if (p.kind !== 'confetti') continue;
        const sx = ox + p.x * t.scale;
        const sy = oy + p.y * t.scale;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sx, sy);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-3.5, -2, 7, 4);
        ctx.restore();
      }

      // Comic Speech Bubbles
      for (const b of engine.speechBubbles) {
        const sx = ox + b.x * t.scale + 22;
        const sy = oy + b.y * t.scale - 32;
        const p = b.life / b.maxLife;
        const alpha = p < 0.78 ? 1 : (1 - p) / 0.22;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = '900 11px Outfit, system-ui, sans-serif';
        const tw = ctx.measureText(b.text).width;
        const bw = tw + 14;
        const bh = 20;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - bw / 2, sy - bh / 2, bw, bh, 8);
        ctx.fill();
        ctx.stroke();
        // Little pointer tail
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy + bh / 2 - 1);
        ctx.lineTo(sx - 12, sy + bh / 2 + 6);
        ctx.lineTo(sx, sy + bh / 2 - 1);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, sx, sy + 0.5);
        ctx.restore();
      }

      // Signature Thick Tilted Floating Battle Numbers
      for (const f of engine.floatingTexts) {
        const sx = ox + f.x * t.scale;
        const sy = oy + f.y * t.scale;
        const p = f.life / f.maxLife;
        const alpha = p < 0.72 ? 1 : (1 - p) / 0.28;
        const pop = p < 0.14 ? 0.65 + (p / 0.14) * 0.55 : 1.05;
        const mobileFactor = viewW < 640 ? 0.72 : 1;
        const size = Math.max(10, Math.min(20, Math.round(16 * f.scale * pop * mobileFactor)));

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(sx, sy);
        ctx.rotate(f.angle);
        ctx.font = `900 ${size}px Outfit, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, size * 0.26);
        ctx.strokeStyle = '#090c1c';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }

      // Tactical Pincer Attack Arrows (saved + live draft)
      const drawTacticalArrow = (pts: Array<{ x: number; y: number }>, color: string, label?: string) => {
        if (pts.length < 2) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const tracePath = () => {
          ctx.beginPath();
          ctx.moveTo(ox + pts[0].x * t.scale, oy + pts[0].y * t.scale);
          for (let i = 1; i < pts.length; i++) {
            const p0 = pts[i - 1];
            const p1 = pts[i];
            const mx = ox + ((p0.x + p1.x) / 2) * t.scale;
            const my = oy + ((p0.y + p1.y) / 2) * t.scale;
            ctx.quadraticCurveTo(ox + p0.x * t.scale, oy + p0.y * t.scale, mx, my);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(ox + last.x * t.scale, oy + last.y * t.scale);
        };

        // Dark outer outline
        tracePath();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = 18;
        ctx.stroke();

        // Translucent bright tactical arrow body
        tracePath();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 13;
        ctx.stroke();

        // Arrowhead triangle at tip
        const pLast = pts[pts.length - 1];
        const pPrev = pts[Math.max(0, pts.length - 2)];
        const ang = Math.atan2(pLast.y - pPrev.y, pLast.x - pPrev.x);
        const tx = ox + pLast.x * t.scale;
        const ty = oy + pLast.y * t.scale;
        ctx.globalAlpha = 0.9;
        ctx.translate(tx, ty);
        ctx.rotate(ang);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-10, -14);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (label) {
          const mid = pts[Math.floor(pts.length / 2)];
          const lx = ox + mid.x * t.scale;
          const ly = oy + mid.y * t.scale;
          ctx.font = '900 10px Outfit, system-ui, sans-serif';
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(lx - tw / 2 - 6, ly - 9, tw + 12, 18, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef9c3';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, lx, ly + 0.5);
        }
        ctx.restore();
      };

      for (const arrow of engine.arrows) {
        drawTacticalArrow(arrow.points, arrow.color, arrow.label);
      }
      if (isDrawingArrow && draftArrow.length >= 2) {
        drawTacticalArrow(draftArrow, '#fde047');
      }

      // Active Tool Targeting Reticle (or Sandbox Brush cursor)
      if (engine.phase === 'playing' && engine.mode === 'sandbox' && engine.sandboxBrush && !engine.activeTool && engine.hoverGx >= 0) {
        const sx = ox + (engine.hoverGx + 0.5) * t.scale;
        const sy = oy + (engine.hoverGy + 0.5) * t.scale;
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(sx, sy, 7 * t.scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (engine.phase === 'playing' && engine.activeTool && engine.hoverGx >= 0 && engine.hoverGy >= 0) {
        const sx = ox + (engine.hoverGx + 0.5) * t.scale;
        const sy = oy + (engine.hoverGy + 0.5) * t.scale;
        const r =
          engine.activeTool === 'nuke'
            ? 12 * t.scale
            : engine.activeTool === 'missile'
              ? 6 * t.scale
              : Math.max(12, t.scale * 2.1);
        ctx.save();
        ctx.strokeStyle =
          engine.activeTool === 'nuke'
            ? '#a3e635'
            : engine.activeTool === 'missile'
              ? '#fb7185'
              : engine.activeTool === 'jet'
                ? '#60a5fa'
                : engine.activeTool === 'tank'
                  ? '#84cc16'
                  : engine.activeTool === 'warship'
                    ? '#c084fc'
                    : engine.activeTool === 'submarine'
                      ? '#22d3ee'
                      : engine.activeTool === 'paratrooper'
                        ? '#f472b6'
                        : engine.activeTool === 'spy'
                          ? '#fbbf24'
                          : engine.activeTool === 'bridge'
                            ? '#d6d3d1'
                            : engine.activeTool === 'satellite'
                              ? '#67e8f9'
                              : '#4ade80';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Nuke blinding screen flash overlay
      if (engine.screenFlash > 0.01) {
        ctx.fillStyle = `rgba(254, 249, 195, ${engine.screenFlash})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [engine]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full block cursor-crosshair"
    />
  );
}
