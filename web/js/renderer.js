/* ==========================================================================
   DART — Cached 60FPS 3D Canvas Renderer
   Depth B (Tactile Glass/Plastic) · Board A (Soft Small Dots) · Open Chevron (-›)
   ========================================================================== */
(function (global) {
  'use strict';

  function createRenderer(canvas, callbacks) {
    const ctx = canvas.getContext('2d');
    const staticCanvas = document.createElement('canvas');
    const staticCtx = staticCanvas.getContext('2d');
    const dpr = Math.min(global.devicePixelRatio || 1, 2);

    let boardPx = 560;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let staticDirty = true;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 40) return;
      boardPx = Math.round(rect.width);
      canvas.width = boardPx * dpr;
      canvas.height = boardPx * dpr;
      staticCanvas.width = boardPx * dpr;
      staticCanvas.height = boardPx * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      staticDirty = true;
    }

    function markDirty() {
      staticDirty = true;
    }

    function getMetrics(grid) {
      const pad = Math.max(12, boardPx * 0.042);
      const cell = (boardPx - pad * 2) / grid;
      return { pad, cell, boardPx };
    }

    function cellCenter(grid, c, r) {
      const m = getMetrics(grid);
      return [m.pad + (c + 0.5) * m.cell, m.pad + (r + 0.5) * m.cell];
    }

    function clampPan() {
      if (zoom <= 1.001) {
        zoom = 1;
        panX = 0;
        panY = 0;
        return;
      }
      const maxPan = (boardPx * (zoom - 1)) / 2;
      panX = Math.max(-maxPan, Math.min(maxPan, panX));
      panY = Math.max(-maxPan, Math.min(maxPan, panY));
    }

    function setZoom(newZoom) {
      zoom = Math.max(1, Math.min(3.2, newZoom));
      clampPan();
      staticDirty = true;
      return zoom;
    }

    function getZoom() {
      return zoom;
    }

    function setPan(nx, ny) {
      panX = nx;
      panY = ny;
      clampPan();
      staticDirty = true;
    }

    function getPan() {
      return { x: panX, y: panY };
    }

    function screenToWorld(sx, sy) {
      const cx = boardPx / 2;
      const cy = boardPx / 2;
      return [
        (sx - cx - panX) / zoom + cx,
        (sy - cy - panY) / zoom + cy
      ];
    }

    function applyCamera(targetCtx) {
      const cx = boardPx / 2;
      const cy = boardPx / 2;
      targetCtx.translate(cx + panX, cy + panY);
      targetCtx.scale(zoom, zoom);
      targetCtx.translate(-cx, -cy);
    }

    function sampleSubpath(pts, startDist, endDist) {
      const segLens = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        segLens.push(l);
        total += l;
      }
      const s = Math.max(0, Math.min(total, startDist));
      const e = Math.max(s + 0.01, Math.min(total, endDist));
      const out = [];
      let acc = 0;
      for (let i = 0; i < segLens.length; i++) {
        const l = segLens[i];
        const segStart = acc;
        const segEnd = acc + l;
        if (segEnd >= s && segStart <= e) {
          const t0 = Math.max(0, (s - segStart) / l);
          const t1 = Math.min(1, (e - segStart) / l);
          const p0 = [
            pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t0,
            pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t0
          ];
          const p1 = [
            pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t1,
            pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t1
          ];
          if (out.length === 0) out.push(p0);
          out.push(p1);
        }
        acc = segEnd;
      }
      return out;
    }

    // Approved Style 3: Razor-crisp Open Chevron (-›) arrowhead
    function traceChevronHead(targetCtx, tipX, tipY, angle, headLen, headHalfW) {
      targetCtx.save();
      targetCtx.translate(tipX, tipY);
      targetCtx.rotate(angle);
      targetCtx.beginPath();
      targetCtx.moveTo(0, 0);
      targetCtx.lineTo(-headLen * 0.92, -headHalfW);
      targetCtx.lineTo(-headLen * 1.12, -headHalfW * 0.78);
      targetCtx.lineTo(-headLen * 0.50, 0);
      targetCtx.lineTo(-headLen * 1.12, headHalfW * 0.78);
      targetCtx.lineTo(-headLen * 0.92, headHalfW);
      targetCtx.closePath();
      targetCtx.restore();
    }

    function drawChevronLayer(targetCtx, pts, dir, shaftW, headLen, headHalfW, color, offsetY, alpha) {
      if (pts.length < 2) return;
      targetCtx.save();
      targetCtx.globalAlpha = alpha;
      targetCtx.translate(0, offsetY);

      const last = pts[pts.length - 1];
      const angle = Math.atan2(dir[1], dir[0]);
      const tipX = last[0] + Math.cos(angle) * (headLen * 0.48);
      const tipY = last[1] + Math.sin(angle) * (headLen * 0.48);

      targetCtx.beginPath();
      targetCtx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        targetCtx.lineTo(pts[i][0], pts[i][1]);
      }
      targetCtx.strokeStyle = color;
      targetCtx.lineWidth = shaftW;
      targetCtx.lineCap = 'butt';
      targetCtx.lineJoin = 'round';
      targetCtx.stroke();

      // Smooth rounded tail cap only (zero protrusion at chevron tip)
      targetCtx.beginPath();
      targetCtx.arc(pts[0][0], pts[0][1], shaftW / 2, 0, Math.PI * 2);
      targetCtx.fillStyle = color;
      targetCtx.fill();

      traceChevronHead(targetCtx, tipX, tipY, angle, headLen, headHalfW);
      targetCtx.fillStyle = color;
      targetCtx.fill();
      targetCtx.restore();
    }

    // Approved Depth B: Tactile Glass/Plastic 3D shading
    function drawTactileArrow(targetCtx, pts, dir, shaftW, headLen, headHalfW, col, pal, lift, alpha, pulse, isHover) {
      const scale = shaftW / 12;
      const ext = Math.max(1.2, 3.8 * scale);
      const shY = Math.max(2.0, 5.8 * scale);

      if (col.glow || pulse > 0 || isHover) {
        targetCtx.save();
        targetCtx.shadowColor = pulse > 0
          ? (col.glow || pal.accent)
          : (isHover ? (col.glow || pal.hoverGlow) : col.glow);
        targetCtx.shadowBlur = pulse > 0 ? 16 * pulse : (isHover ? 11 : Math.max(4, 9 * scale));
        drawChevronLayer(
          targetCtx, pts, dir, shaftW, headLen, headHalfW, col.main,
          0.4 + lift, alpha * (pulse > 0 ? 0.92 : (isHover ? 0.78 : 0.42))
        );
        targetCtx.restore();
      }

      // Soft drop shadow
      targetCtx.save();
      targetCtx.shadowColor = pal.shadow;
      targetCtx.shadowBlur = Math.max(2.5, 5.5 * scale);
      targetCtx.shadowOffsetY = Math.max(1, 1.8 * scale);
      drawChevronLayer(targetCtx, pts, dir, shaftW, headLen, headHalfW, pal.shadow, shY, alpha * 0.50);
      targetCtx.restore();

      // Solid bevelled extrusion wall
      const steps = Math.max(1, Math.min(3, Math.ceil(ext)));
      for (let s = steps; s >= 1; s--) {
        drawChevronLayer(targetCtx, pts, dir, shaftW, headLen, headHalfW, col.side, (s / steps) * ext + lift, alpha);
      }

      // Glossy top surface
      drawChevronLayer(targetCtx, pts, dir, shaftW, headLen, headHalfW, col.main, lift, alpha);

      // Subtle glossy upper-edge specular sheen
      if (shaftW >= 4.2) {
        targetCtx.save();
        targetCtx.globalAlpha = alpha * (isHover ? 0.85 : 0.65);
        targetCtx.translate(0, lift);
        targetCtx.beginPath();
        targetCtx.moveTo(pts[0][0], pts[0][1] - shaftW * 0.23);
        for (let i = 1; i < pts.length; i++) {
          targetCtx.lineTo(pts[i][0], pts[i][1] - shaftW * 0.23);
        }
        targetCtx.strokeStyle = pal.highlight;
        targetCtx.lineWidth = Math.max(1.0, shaftW * 0.2);
        targetCtx.lineCap = 'round';
        targetCtx.lineJoin = 'round';
        targetCtx.stroke();
        targetCtx.restore();
      }
    }

    function rebuildStaticLayer(state) {
      const pal = global.DartConfig.THEMES[state.theme];
      const dotSpec = global.DartConfig.DOT_STYLE;
      const m = getMetrics(state.grid);

      staticCtx.clearRect(0, 0, boardPx, boardPx);
      staticCtx.fillStyle = pal.boardBg;
      staticCtx.beginPath();
      staticCtx.roundRect(1, 1, boardPx - 2, boardPx - 2, 22);
      staticCtx.fill();
      staticCtx.strokeStyle = pal.boardBorder;
      staticCtx.lineWidth = 1.5;
      staticCtx.stroke();

      staticCtx.save();
      staticCtx.beginPath();
      staticCtx.roundRect(2.5, 2.5, boardPx - 5, boardPx - 5, 20);
      staticCtx.clip();
      applyCamera(staticCtx);

      // Approved Board A: Soft Small Dots
      const dotAlpha = state.theme === 'light' ? dotSpec.alphaLight : dotSpec.alphaDark;
      const dotR = Math.max(dotSpec.minR, Math.min(dotSpec.maxR, m.cell * dotSpec.rScale));
      staticCtx.fillStyle = 'rgba(' + pal.dotRgb + ', ' + dotAlpha + ')';
      for (let r = 0; r < state.grid; r++) {
        for (let c = 0; c < state.grid; c++) {
          const pt = cellCenter(state.grid, c, r);
          staticCtx.beginPath();
          staticCtx.arc(pt[0], pt[1], dotR, 0, Math.PI * 2);
          staticCtx.fill();
        }
      }

      const shaftW = Math.max(3.6, Math.min(16, m.cell * 0.30));
      const headLen = shaftW * 1.82;
      const headHalfW = shaftW * 1.12;

      for (let i = 0; i < state.arrows.length; i++) {
        const a = state.arrows[i];
        if (a.state !== 'idle') continue;
        if (a.id === state.hoveredId || a.id === state.hintedId) continue;
        const col = pal.colors[a.ci % pal.colors.length];
        const basePts = a.cells.map(function (cellCoord) {
          return cellCenter(state.grid, cellCoord[0], cellCoord[1]);
        });
        drawTactileArrow(staticCtx, basePts, a.dir, shaftW, headLen, headHalfW, col, pal, 0, 1, 0, false);
      }

      staticCtx.restore();
      staticDirty = false;
    }

    function render(state, now) {
      if (state.hintedId !== null && now >= state.hintUntil) {
        state.hintedId = null;
        staticDirty = true;
      }

      if (staticDirty) {
        rebuildStaticLayer(state);
      }

      const pal = global.DartConfig.THEMES[state.theme];
      const m = getMetrics(state.grid);
      const shaftW = Math.max(3.6, Math.min(16, m.cell * 0.30));
      const headLen = shaftW * 1.82;
      const headHalfW = shaftW * 1.12;

      ctx.clearRect(0, 0, boardPx, boardPx);
      ctx.drawImage(staticCanvas, 0, 0, boardPx, boardPx);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(2.5, 2.5, boardPx - 5, boardPx - 5, 20);
      ctx.clip();
      applyCamera(ctx);

      let anyArrowFinished = false;

      for (let i = 0; i < state.arrows.length; i++) {
        const a = state.arrows[i];
        if (a.state === 'gone') continue;

        const isHover = a.id === state.hoveredId && a.state === 'idle' && state.status === 'playing';
        const isHint = a.id === state.hintedId && a.state === 'idle';
        if (a.state === 'idle' && !isHover && !isHint) continue;

        const col = pal.colors[a.ci % pal.colors.length];
        const basePts = a.cells.map(function (cellCoord) {
          return cellCenter(state.grid, cellCoord[0], cellCoord[1]);
        });
        const bodyLen = (a.cells.length - 1) * m.cell;
        const head = basePts[basePts.length - 1];
        const dx = a.dir[0];
        const dy = a.dir[1];
        const extPts = basePts.concat([[head[0] + dx * (boardPx * 1.8), head[1] + dy * (boardPx * 1.8)]]);

        let advance = 0;
        let alpha = 1;
        let bumpRingProgress = 0;
        const lift = isHover ? -Math.max(1.2, m.cell * 0.08) : 0;
        const pulse = isHint ? (0.55 + 0.45 * Math.sin(now * 0.013)) : 0;

        if (a.state === 'exiting') {
          const p = Math.min(1, (now - a.animStart) / 440);
          const ease = p < 0.22 ? 2.2 * p * p : 0.106 + (p - 0.22) * 1.146 * (0.65 + 0.52 * p);
          advance = ease * (bodyLen + a.exitDist * m.cell + boardPx * 0.22);
          if (p > 0.74) alpha = Math.max(0, 1 - (p - 0.74) / 0.26);
          if (p >= 1) {
            a.state = 'gone';
            anyArrowFinished = true;
            continue;
          }
        } else if (a.state === 'blocked') {
          // Full-Travel Bump & Bounce: travel all the way to the blocking obstacle before bumping!
          const elapsed = now - a.animStart;
          const travelDist = Math.max(m.cell * 0.24, (a.blockDist - 0.62) * m.cell);

          if (elapsed < a.outDur) {
            const u = elapsed / a.outDur;
            const easeIn = u * u * (2.2 - 1.2 * u);
            advance = Math.min(1, easeIn) * travelDist;
          } else {
            if (!a.impacted) {
              a.impacted = true;
              if (callbacks && callbacks.onBlockedImpact) callbacks.onBlockedImpact(a);
            }
            const backElapsed = elapsed - a.outDur;
            const v = Math.min(1, backElapsed / a.backDur);
            const easeOut = 1 - Math.pow(1 - v, 2.4);
            advance = Math.max(0, (1 - easeOut) * travelDist);

            const ringP = Math.min(1, backElapsed / 280);
            bumpRingProgress = ringP < 1 ? (1 - ringP) : 0;

            if (v >= 1) {
              a.state = 'idle';
              staticDirty = true;
            }
          }
        }

        const drawPts = sampleSubpath(extPts, advance, advance + bodyLen);
        drawTactileArrow(ctx, drawPts, a.dir, shaftW, headLen, headHalfW, col, pal, lift, alpha, pulse, isHover);

        if (bumpRingProgress > 0.03 && a.bumpPos) {
          const expand = 1 - bumpRingProgress;
          ctx.beginPath();
          ctx.arc(
            a.bumpPos[0],
            a.bumpPos[1],
            Math.max(3.5, m.cell * 0.16) + expand * Math.max(7, m.cell * 0.42),
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = pal.bumpRing;
          ctx.lineWidth = Math.max(1.6, m.cell * 0.09) * bumpRingProgress;
          ctx.globalAlpha = bumpRingProgress;
          ctx.stroke();
        }
      }

      ctx.restore();

      if (anyArrowFinished && callbacks && callbacks.onArrowExited) {
        callbacks.onArrowExited();
      }
    }

    return {
      resize,
      markDirty,
      getMetrics,
      cellCenter,
      setZoom,
      getZoom,
      setPan,
      getPan,
      screenToWorld,
      render
    };
  }

  global.DartRenderer = {
    createRenderer
  };
})(typeof window !== 'undefined' ? window : globalThis);
