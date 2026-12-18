/**
 * Interactive Riemann Hypothesis Visualizer (app.js)
 * Depends on window.RiemannMath from math.js
 */
(function () {
  'use strict';

  const RM = window.RiemannMath;
  const LIVE_URL = 'https://sidhumanbirsingh.github.io/riemann-hypothesis-visualizer/';

  // ---------- Application State ----------
  const state = {
    activeTab: 'tab-zeta',
    activeSubtab: 'sub-lehmer',
    sigma: 0.5,
    t: 38.0,
    playingT: false,
    speedT: 0.06,
    lehmerPreset: '7005', // '7005' or '17143'
    deltaZ: 0.0,
    mertensMaxX: 2500,
    harmonics: 18,
    rogueZero: false,
    animatingPrimes: false,
    selectedMilestone: 5, // Nov 2026 Lean 4
    activePostKey: 'story'
  };

  // Precompute Mertens data once (<2ms)
  const mertensData = RM.precomputeMertens(5000);

  // Cached offscreen strip heatmap
  let stripCacheCanvas = null;

  // ---------- Helpers ----------
  function setupHiDPICanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(100, Math.floor(rect.width));
    const h = Math.max(80, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function clearBg(ctx, w, h) {
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, w, h);
  }

  // ---------- Tab 1: Zeta Spiral, Waveform & Critical Strip ----------
  function drawSpiral() {
    const canvas = document.getElementById('canvas-spiral');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearBg(ctx, w, h);

    const cx = w * 0.45;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * 0.145;

    // Grid circles & axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    [1, 2, 3].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Glowing origin crosshair (0,0)
    const originGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
    originGlow.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    originGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = originGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText('(0, 0) Zero Target', cx + 10, cy - 8);

    // Trajectory from tStart to state.t
    const tEnd = state.t;
    const tStart = Math.max(0.4, tEnd - 16);
    const steps = 280;

    for (let i = 0; i < steps; i++) {
      const t0 = tStart + ((tEnd - tStart) * i) / steps;
      const t1 = tStart + ((tEnd - tStart) * (i + 1)) / steps;
      const z0 = RM.zeta(state.sigma, t0);
      const z1 = RM.zeta(state.sigma, t1);

      const x0 = cx + z0.re * scale;
      const y0 = cy - z0.im * scale;
      const x1 = cx + z1.re * scale;
      const y1 = cy - z1.im * scale;

      const alpha = 0.08 + 0.92 * (i / steps);
      const isHalf = Math.abs(state.sigma - 0.5) < 0.006;
      ctx.strokeStyle = isHalf
        ? `rgba(56, 189, 248, ${alpha.toFixed(2)})`
        : `rgba(251, 113, 133, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.5 + 1.4 * (i / steps);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Current vector tip
    const zNow = RM.zeta(state.sigma, tEnd);
    const tx = cx + zNow.re * scale;
    const ty = cy - zNow.im * scale;
    const absZ = Math.hypot(zNow.re, zNow.im);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = absZ < 0.08 ? '#34d399' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(tx, ty, 6, 0, Math.PI * 2);
    ctx.fill();

    // Update readouts
    document.getElementById('val-s').textContent = `${state.sigma.toFixed(3)} + ${state.t.toFixed(2)}i`;
    const absEl = document.getElementById('val-absz');
    absEl.textContent = absZ.toFixed(4);
    absEl.className = absZ < 0.05 ? 'mono emerald' : 'mono amber';
  }

  function drawZetaWave() {
    const canvas = document.getElementById('canvas-zeta-wave');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearBg(ctx, w, h);

    const padL = 42;
    const padR = 14;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxT = 55;
    const maxMag = 4.0;

    // Axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    // Zero markers on x-axis
    RM.ZEROS_50.forEach((zt) => {
      if (zt <= maxT) {
        const x = padL + (zt / maxT) * plotW;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
      }
    });

    // Magnitude curve |zeta(sigma + i*t)|
    const samples = 260;
    const isHalf = Math.abs(state.sigma - 0.5) < 0.006;
    ctx.strokeStyle = isHalf ? '#38bdf8' : '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const tVal = 0.5 + ((maxT - 0.5) * i) / samples;
      const z = RM.zeta(state.sigma, tVal);
      const mag = Math.min(maxMag, Math.hypot(z.re, z.im));
      const x = padL + (tVal / maxT) * plotW;
      const y = padT + plotH - (mag / maxMag) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Current t cursor
    const curX = padL + (state.t / maxT) * plotW;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText(`|ζ(${state.sigma.toFixed(3)} + it)|`, padL + 6, padT + 12);
    ctx.fillText('0', 22, padT + plotH + 3);
    ctx.fillText('t = 55', padL + plotW - 44, padT + plotH + 17);
  }

  function ensureStripCache() {
    if (stripCacheCanvas) return stripCacheCanvas;
    const cw = 180;
    const ch = 120;
    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d');
    const img = octx.createImageData(cw, ch);

    for (let py = 0; py < ch; py++) {
      const tVal = 55 * (1 - py / (ch - 1));
      for (let px = 0; px < cw; px++) {
        const sig = px / (cw - 1);
        const z = RM.zeta(sig, Math.max(0.5, tVal));
        const mag = Math.hypot(z.re, z.im);
        // Darken near zero, glow cyan/blue elsewhere
        const intensity = Math.min(1, Math.log1p(mag) / 1.8);
        const idx = (py * cw + px) * 4;
        img.data[idx] = Math.floor(8 + 25 * intensity);
        img.data[idx + 1] = Math.floor(15 + 95 * intensity);
        img.data[idx + 2] = Math.floor(32 + 165 * intensity);
        img.data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    stripCacheCanvas = off;
    return off;
  }

  function drawCriticalStrip() {
    const canvas = document.getElementById('canvas-strip');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearBg(ctx, w, h);

    const padL = 42;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const cache = ensureStripCache();
    ctx.drawImage(cache, padL, padT, plotW, plotH);

    // Critical line sigma = 0.5
    const halfX = padL + 0.5 * plotW;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(halfX, padT);
    ctx.lineTo(halfX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Exact zeros along sigma = 0.5
    RM.ZEROS_50.forEach((zt) => {
      if (zt <= 55) {
        const zy = padT + plotH * (1 - zt / 55);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(halfX, zy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Live cursor (sigma, t)
    const cx = padL + state.sigma * plotW;
    const cy = padT + plotH * (1 - state.t / 55);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText('σ=0', padL, padT + plotH + 17);
    ctx.fillText('σ=0.5', halfX - 18, padT + plotH + 17);
    ctx.fillText('σ=1', padL + plotW - 22, padT + plotH + 17);
  }

  // ---------- Tab 2A: Lehmer's Phenomenon ----------
  function drawLehmerLab() {
    const is7005 = state.lehmerPreset === '7005';
    const tCenter = is7005 ? 7005.0818 : 17143.802;
    const macroSpan = 1.2;
    const microSpan = is7005 ? 0.045 : 0.036;
    const microYMax = is7005 ? 0.008 : 0.0055;
    const peakThreshold = is7005 ? 0.00393 : 0.00206;

    // 1. Macro Canvas
    const cMacro = document.getElementById('canvas-lehmer-macro');
    if (cMacro) {
      const { ctx, w, h } = setupHiDPICanvas(cMacro);
      clearBg(ctx, w, h);
      const padL = 46, padR = 14, padT = 18, padB = 24;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const yMax = 9.0;

      // Zero axis
      const y0 = padT + ph / 2;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + pw, y0);
      ctx.stroke();

      // Highlight micro window
      const mx0 = padL + ((tCenter - microSpan - (tCenter - macroSpan)) / (2 * macroSpan)) * pw;
      const mx1 = padL + ((tCenter + microSpan - (tCenter - macroSpan)) / (2 * macroSpan)) * pw;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(mx0, padT, Math.max(4, mx1 - mx0), ph);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const samples = 220;
      for (let i = 0; i <= samples; i++) {
        const tv = tCenter - macroSpan + (2 * macroSpan * i) / samples;
        const zv = RM.hardyZ(tv);
        const x = padL + (i / samples) * pw;
        const y = y0 - (zv / yMax) * (ph * 0.46);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(`Macro Hardy Z(t) around t = ${tCenter.toFixed(2)} (±9 swings)`, padL + 6, padT + 12);
    }

    // 2. Micro Canvas
    const cMicro = document.getElementById('canvas-lehmer-micro');
    const broken = state.deltaZ < -peakThreshold;
    if (cMicro) {
      const { ctx, w, h } = setupHiDPICanvas(cMicro);
      clearBg(ctx, w, h);
      const padL = 56, padR = 14, padT = 22, padB = 26;
      const pw = w - padL - padR;
      const ph = h - padT - padB;

      const y0 = padT + ph * 0.52;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + pw, y0);
      ctx.stroke();

      ctx.strokeStyle = broken ? '#fb7185' : '#34d399';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const samples = 200;
      for (let i = 0; i <= samples; i++) {
        const tv = tCenter - microSpan + (2 * microSpan * i) / samples;
        const zv = RM.hardyZ(tv) + state.deltaZ;
        const x = padL + (i / samples) * pw;
        const y = y0 - (zv / microYMax) * (ph * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(
        `Microscope Z(t) + (${state.deltaZ.toFixed(4)}) | Peak = ${(peakThreshold + state.deltaZ).toFixed(5)}`,
        padL + 6,
        padT + 12
      );
      ctx.fillText('0.000', 8, y0 + 4);
    }

    // 3. Zero-Splitting Inset
    const cSplit = document.getElementById('canvas-lehmer-split');
    if (cSplit) {
      const { ctx, w, h } = setupHiDPICanvas(cSplit);
      clearBg(ctx, w, h);
      const halfX = w * 0.5;
      const cy = h * 0.5;

      // Critical line
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(halfX, 20);
      ctx.lineTo(halfX, h - 20);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText('σ = 1/2 (Critical Line)', halfX + 8, 30);

      if (!broken) {
        const ratio = Math.max(0.05, Math.sqrt((peakThreshold + state.deltaZ) / peakThreshold));
        const dy = 48 * ratio;
        [cy - dy, cy + dy].forEach((zy) => {
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.arc(halfX, zy, 7, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#34d399';
        ctx.fillText('2 distinct zeros on σ = 1/2', 16, h - 18);
      } else {
        const excess = Math.abs(state.deltaZ) - peakThreshold;
        const dx = Math.min(w * 0.32, 18 + Math.sqrt(excess * 1000) * 32);
        [halfX - dx, halfX + dx].forEach((zx) => {
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.arc(zx, cy, 8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#fb7185';
        ctx.fillText('SPLIT OFF-LINE: σ = 1/2 ± δ (RH FALSE!)', 16, h - 18);
      }
    }

    const badge = document.getElementById('lehmer-status-badge');
    if (badge) {
      if (broken) {
        badge.className = 'status-badge status-danger';
        badge.textContent = 'COUNTEREXAMPLE TRIGGERED: RH COLLAPSES';
      } else {
        badge.className = 'status-badge status-ok';
        badge.textContent = 'RH INTACT: 2 REAL ZEROS ON σ = 1/2';
      }
    }
  }

  // ---------- Tab 2B: Mertens Conjecture Trap ----------
  function drawMertensLab() {
    const maxX = state.mertensMaxX;
    const M = mertensData.M;

    // 1. M(x) vs +/- sqrt(x)
    const c1 = document.getElementById('canvas-mertens');
    if (c1) {
      const { ctx, w, h } = setupHiDPICanvas(c1);
      clearBg(ctx, w, h);
      const padL = 48, padR = 14, padT = 20, padB = 26;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const yMax = Math.sqrt(maxX) * 1.12;
      const y0 = padT + ph / 2;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + pw, y0);
      ctx.stroke();

      // +sqrt(x) and -sqrt(x) bounds
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.75)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      [1, -1].forEach((sign) => {
        ctx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const xVal = 1 + ((maxX - 1) * i) / 180;
          const x = padL + (xVal / maxX) * pw;
          const y = y0 - (sign * Math.sqrt(xVal) / yMax) * (ph * 0.46);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // M(x)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      const step = Math.max(1, Math.floor(maxX / 600));
      for (let n = 1; n <= maxX; n += step) {
        const x = padL + (n / maxX) * pw;
        const y = y0 - (M[n] / yMax) * (ph * 0.46);
        if (n === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(`M(x) vs ±√x (1 ≤ x ≤ ${maxX})`, padL + 6, padT + 12);
    }

    // 2. Normalized M(x)/sqrt(x)
    const c2 = document.getElementById('canvas-mertens-norm');
    if (c2) {
      const { ctx, w, h } = setupHiDPICanvas(c2);
      clearBg(ctx, w, h);
      const padL = 48, padR = 14, padT = 18, padB = 24;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const y0 = padT + ph / 2;
      const yMax = 1.15;

      // +/- 1 lines
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.7)';
      ctx.setLineDash([4, 4]);
      [1, -1].forEach((s) => {
        const y = y0 - (s / yMax) * (ph * 0.45);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pw, y);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const step = Math.max(1, Math.floor(maxX / 600));
      for (let n = 1; n <= maxX; n += step) {
        const ratio = M[n] / Math.sqrt(n);
        const x = padL + (n / maxX) * pw;
        const y = y0 - (ratio / yMax) * (ph * 0.45);
        if (n === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText('Normalized M(x) / √x (Trapped inside ±0.6 here, yet breaks ±1 past 10¹⁴!)', padL + 6, padT + 12);
    }
  }

  // ---------- Tab 3: Prime Wave Synthesizer ----------
  function drawPrimesLab() {
    const xMin = 2;
    const xMax = 48;
    const K = state.harmonics;
    const rogue = { enabled: state.rogueZero, sigma: 0.86, t: 18.4 };

    // 1. Main psi(x) vs Riemann Explicit Formula
    const c1 = document.getElementById('canvas-primes');
    if (c1) {
      const { ctx, w, h } = setupHiDPICanvas(c1);
      clearBg(ctx, w, h);
      const padL = 44, padR = 14, padT = 20, padB = 26;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const yMax = 55;

      // Exact staircase psi(x)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const samples = 240;
      for (let i = 0; i <= samples; i++) {
        const xv = xMin + ((xMax - xMin) * i) / samples;
        const yv = RM.psiExact(xv);
        const x = padL + ((xv - xMin) / (xMax - xMin)) * pw;
        const y = padT + ph - (yv / yMax) * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Explicit formula wave
      ctx.strokeStyle = state.rogueZero ? '#fb7185' : '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const xv = xMin + ((xMax - xMin) * i) / samples;
        const yv = RM.psiExplicit(xv, K, rogue);
        const x = padL + ((xv - xMin) / (xMax - xMin)) * pw;
        const y = padT + ph - (yv / yMax) * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(`Exact ψ(x) (cyan) vs ${K}-Zero Synthesis (gold${state.rogueZero ? ' + ROGUE σ=0.86' : ''})`, padL + 6, padT + 12);
    }

    // 2. Residual Error (psi(x) - x) + Envelopes
    const c2 = document.getElementById('canvas-prime-error');
    if (c2) {
      const { ctx, w, h } = setupHiDPICanvas(c2);
      clearBg(ctx, w, h);
      const padL = 44, padR = 14, padT = 18, padB = 24;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const yMax = state.rogueZero ? 14 : 8;
      const y0 = padT + ph / 2;

      // +/- sqrt(x) corridor
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
      ctx.setLineDash([4, 4]);
      [1, -1].forEach((s) => {
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const xv = xMin + ((xMax - xMin) * i) / 120;
          const x = padL + ((xv - xMin) / (xMax - xMin)) * pw;
          const y = y0 - (s * Math.sqrt(xv) / yMax) * (ph * 0.45);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Explicit residual
      ctx.strokeStyle = state.rogueZero ? '#fb7185' : '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const samples = 220;
      for (let i = 0; i <= samples; i++) {
        const xv = xMin + ((xMax - xMin) * i) / samples;
        const err = RM.psiExplicit(xv, K, rogue) - xv;
        const x = padL + ((xv - xMin) / (xMax - xMin)) * pw;
        const y = y0 - (err / yMax) * (ph * 0.45);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(
        state.rogueZero
          ? 'Residual ψ(x) - x: ROGUE x^0.86 WAVE BREAKS ±√x CORRIDOR!'
          : 'Residual ψ(x) - x bounded inside ±√x (dashed green)',
        padL + 6,
        padT + 12
      );
    }

    const badge = document.getElementById('prime-status-badge');
    if (badge) {
      if (state.rogueZero) {
        badge.className = 'status-badge status-danger';
        badge.textContent = 'ROGUE ZERO ACTIVE: ERROR EXPLODES TO ±x^0.86';
      } else {
        badge.className = 'status-badge status-ok';
        badge.textContent = 'RH ERROR CORRIDOR: ±√x';
      }
    }
  }

  // ---------- Tab 4: Claimed Proofs & Nov 2026 Lean 4 Map ----------
  const MILESTONES = [
    {
      year: '1885 / 1897',
      title: 'Stieltjes & Mertens Conjecture',
      status: 'DISPROVED (1985)',
      pill: 'pill-rose',
      summary: 'Claimed |M(x)| < √x for all x > 1, which would imply RH. Held for billions of cases, yet Odlyzko & te Riele proved it false past ~10¹⁴.'
    },
    {
      year: '1945',
      title: 'Hans Rademacher',
      status: 'WITHDRAWN',
      pill: 'pill-rose',
      summary: 'Announced a proof of RH; Time Magazine reported it. Siegel found a subtle analytic error before publication.'
    },
    {
      year: '1985–2004',
      title: 'Louis de Branges',
      status: 'COUNTEREXAMPLED',
      pill: 'pill-rose',
      summary: 'Proposed a Hilbert-space positivity approach. Conrey & Li (2000) proved the required positivity condition actually fails for ζ(s).'
    },
    {
      year: '2018',
      title: 'Sir Michael Atiyah',
      status: 'REJECTED',
      pill: 'pill-rose',
      summary: 'Claimed a short proof using a "Todd function" and fine-structure constant. Mathematicians found unbridged logical gaps.'
    },
    {
      year: '2024',
      title: 'Larry Guth & James Maynard',
      status: 'VERIFIED ADVANCE',
      pill: 'pill-amber',
      summary: 'First major improvement in 80+ years to Ingham’s zero-density bound (N(σ, T) ≤ T^(30(1−σ)/13 + o(1))), sharpening prime gap bounds.'
    },
    {
      year: 'Nov 20, 2026',
      title: 'Levent Alpöge & Claude (Lean 4)',
      status: 'LEAN 4 KERNEL VERIFIED',
      pill: 'pill-emerald',
      summary: 'Released ~17M lines of Lean 4 across 175k+ files (compressed to ~300k lines by Luke Sernau on Nov 25). Compiled with zero errors by Lean FRO & Mathlib (Nov 21). Transports Weil-conjecture techniques to ℤ via theta functions & quadratic twists. Clay Millennium Prize still open pending multi-year human digestion.'
    }
  ];

  function drawProofArch() {
    const canvas = document.getElementById('canvas-proof-arch');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearBg(ctx, w, h);

    // Draw Nov 2026 Lean 4 Proof Architecture vs Historical Gap
    const nodes = [
      { x: w * 0.16, y: h * 0.25, label: 'Weil Conjectures', sub: 'Fq(t) Geometry', color: '#38bdf8' },
      { x: w * 0.16, y: h * 0.70, label: 'Theta Functions', sub: '& Quadratic Twists', color: '#a78bfa' },
      { x: w * 0.48, y: h * 0.47, label: 'Restricted Prime Sums', sub: 'Transport Bridge to ℤ', color: '#fbbf24' },
      { x: w * 0.80, y: h * 0.28, label: 'Lean 4 Kernel (Nov 21)', sub: '17M → 300k lines • 0 errors', color: '#34d399' },
      { x: w * 0.80, y: h * 0.72, label: 'Clay Millennium Review', sub: 'Human Digestion Ongoing', color: '#fb7185' }
    ];

    const edges = [
      [0, 2],
      [1, 2],
      [2, 3],
      [3, 4]
    ];

    ctx.lineWidth = 2;
    edges.forEach(([a, b]) => {
      const n1 = nodes[a];
      const n2 = nodes[b];
      ctx.strokeStyle = b === 4 ? 'rgba(251, 113, 133, 0.55)' : 'rgba(56, 189, 248, 0.5)';
      if (b === 4) ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(n1.x, n1.y);
      ctx.lineTo(n2.x, n2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    nodes.forEach((n) => {
      const bw = Math.min(205, w * 0.27);
      const bh = 62;
      ctx.fillStyle = '#0f1422';
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(n.x - bw / 2, n.y - bh / 2, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.label, n.x, n.y - 4);
      ctx.fillStyle = n.color;
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(n.sub, n.x, n.y + 15);
    });
    ctx.textAlign = 'left';
  }

  function renderTimeline() {
    const container = document.getElementById('proof-timeline');
    if (!container) return;
    container.innerHTML = '';
    MILESTONES.forEach((m, idx) => {
      const el = document.createElement('div');
      el.className = `timeline-item${idx === state.selectedMilestone ? ' active' : ''}`;
      el.innerHTML = `
        <div class="timeline-top">
          <span class="timeline-title">${m.year} — ${m.title}</span>
          <span class="pill ${m.pill}">${m.status}</span>
        </div>
        <p class="timeline-desc">${m.summary}</p>
      `;
      el.addEventListener('click', () => {
        state.selectedMilestone = idx;
        renderTimeline();
        const box = document.getElementById('proof-detail-box');
        if (box) {
          box.innerHTML = `<strong>${m.year} — ${m.title} (${m.status}):</strong> ${m.summary}`;
        }
      });
      container.appendChild(el);
    });
  }

  // ---------- LinkedIn Post Studio & PNG Snapshot Exporter ----------
  const LINKEDIN_POSTS = {
    story: `Everyone knows the Riemann Hypothesis is a $1M Millennium Prize problem.
Far fewer people see *why* it defeated mathematicians for 167 years—even after supercomputers verified the first 10 TRILLION zeros.

With the recent Nov 2026 Lean 4 machine-verified proof announcement (17M lines of formal code by Levent Alpöge & Claude, compressed to 300k lines), I built an interactive observatory to show the exact mathematical traps that fooled human intuition for a century:

1️⃣ Lehmer’s Near-Misses (t ≈ 7005.08): Between swings of ±8, the Hardy Z-curve barely peeks above zero (+0.00394). If an arch anywhere near t = 10¹⁰⁰ misses zero by a hair, two zeros split off the critical line and RH collapses.
2️⃣ The Mertens Conjecture Trap: |M(x)| < √x held for billions of numbers for 88 years—and if true, would have proved RH. In 1985 it was proved FALSE past ~10¹⁴.
3️⃣ Prime Wave Synthesis: Watch 50 zeta zeros reconstruct the prime staircase—and watch a single rogue off-line zero shatter the ±√x error corridor.

Try breaking the Riemann Hypothesis yourself (hosted at $0/mo):
👉 ${LIVE_URL}

#Mathematics #RiemannHypothesis #NumberTheory #Lean4 #DataVisualization #AI #PrimeNumbers`,

    ai: `Can AI + formal proof assistants crack a 167-year-old Millennium Prize problem?

In November 2026, Levent Alpöge and Claude produced a 17-million-line Lean 4 formalization of the Riemann Hypothesis that compiled cleanly under Mathlib's kernel—yet human mathematicians will spend years digesting it.

Why is the Riemann Hypothesis so uniquely hostile to intuition and brute-force computing?
Because in analytic number theory, 10,000,000,000,000 numerical checks prove NOTHING about infinity.

I built a zero-dependency interactive web lab so you can see the exact mechanisms behind the difficulty:
• Real-time Euler–Maclaurin ζ(σ + it) spiral in the complex plane
• Live Riemann–Siegel Z(t) microscope on Lehmer pairs (t ≈ 7005.08 & 17143.80) with interactive zero-splitting
• The Mertens Conjecture trap & Skewes' Number
• Prime Wave Synthesizer with an "Inject Rogue Off-Line Zero" toggle

Play with the live interactive app here:
👉 ${LIVE_URL}

#AI #Lean4 #FormalVerification #Mathematics #SoftwareEngineering #DataViz`,

    punchy: `I built an interactive Riemann Hypothesis visualizer where you can actually *break* the Riemann Hypothesis yourself. 🔬

• Shift σ off 0.500 and watch the ζ(s) spiral miss (0, 0)
• Zoom into a real Lehmer near-miss zero (peak +0.00394) and split it off the critical line
• Inject a rogue zero into the Prime Wave Synthesizer and watch the ±√x prime bound explode
• Explore the Nov 2026 Lean 4 proof architecture

Built with pure HTML5 Canvas + JS and launched for $0/month:
👉 ${LIVE_URL}

#Math #DataVisualization #JavaScript #RiemannHypothesis #OpenSource`
  };

  function getActiveMainCanvas() {
    if (state.activeTab === 'tab-zeta') return document.getElementById('canvas-spiral');
    if (state.activeTab === 'tab-hard') {
      return state.activeSubtab === 'sub-lehmer'
        ? document.getElementById('canvas-lehmer-micro')
        : document.getElementById('canvas-mertens');
    }
    if (state.activeTab === 'tab-primes') return document.getElementById('canvas-primes');
    return document.getElementById('canvas-proof-arch');
  }

  function exportPNGSnapshot() {
    const src = getActiveMainCanvas();
    if (!src) return;
    const out = document.createElement('canvas');
    out.width = 1600;
    out.height = 900;
    const ctx = out.getContext('2d');

    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, 1600, 900);

    // Header bar
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px Inter, sans-serif';
    ctx.fillText('The Critical Line: Why the Riemann Hypothesis Is So Hard', 64, 72);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '20px JetBrains Mono, monospace';
    ctx.fillText(`Interactive Observatory • ${LIVE_URL}`, 64, 108);

    // Draw source canvas centered
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 140, 1472, 680);
    ctx.drawImage(src, 66, 142, 1468, 676);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px Inter, sans-serif';
    ctx.fillText('Lehmer Near-Misses • Mertens Trap • Prime Wave Synthesis • Nov 2026 Lean 4 Proof', 64, 862);

    const link = document.createElement('a');
    link.download = 'riemann-hypothesis-visual.png';
    link.href = out.toDataURL('image/png');
    link.click();
  }

  // ---------- Render Dispatcher ----------
  function renderActiveTab() {
    if (state.activeTab === 'tab-zeta') {
      drawSpiral();
      drawZetaWave();
      drawCriticalStrip();
    } else if (state.activeTab === 'tab-hard') {
      if (state.activeSubtab === 'sub-lehmer') drawLehmerLab();
      else drawMertensLab();
    } else if (state.activeTab === 'tab-primes') {
      drawPrimesLab();
    } else if (state.activeTab === 'tab-proofs') {
      drawProofArch();
    }
  }

  // ---------- Event Wiring ----------
  function init() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        state.activeTab = btn.dataset.tab;
        document.getElementById(state.activeTab).classList.add('active');
        requestAnimationFrame(renderActiveTab);
      });
    });

    // Subtab switching
    document.querySelectorAll('.subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.subtab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        state.activeSubtab = btn.dataset.subtab;
        document.getElementById(state.activeSubtab).classList.add('active');
        requestAnimationFrame(renderActiveTab);
      });
    });

    // Tab 1 controls
    const sSlider = document.getElementById('slider-sigma');
    const tSlider = document.getElementById('slider-t');
    const sLbl = document.getElementById('lbl-sigma');
    const tLbl = document.getElementById('lbl-t');

    sSlider.addEventListener('input', () => {
      state.sigma = parseFloat(sSlider.value);
      sLbl.textContent = state.sigma.toFixed(3);
      renderActiveTab();
    });

    tSlider.addEventListener('input', () => {
      state.t = parseFloat(tSlider.value);
      tLbl.textContent = state.t.toFixed(2);
      renderActiveTab();
    });

    document.getElementById('btn-snap-half').addEventListener('click', () => {
      state.sigma = 0.5;
      sSlider.value = '0.5';
      sLbl.textContent = '0.500';
      renderActiveTab();
    });

    document.getElementById('btn-offline').addEventListener('click', () => {
      state.sigma = 0.56;
      sSlider.value = '0.56';
      sLbl.textContent = '0.560';
      renderActiveTab();
    });

    const playBtn = document.getElementById('btn-play-t');
    playBtn.addEventListener('click', () => {
      state.playingT = !state.playingT;
      playBtn.textContent = state.playingT ? '⏸ Pause' : '▶ Play Sweep';
    });

    document.getElementById('select-speed').addEventListener('change', (e) => {
      state.speedT = parseFloat(e.target.value);
    });

    // Zero jump chips
    const chipsBox = document.getElementById('zero-chips');
    RM.ZEROS_50.slice(0, 8).forEach((zt, idx) => {
      const chip = document.createElement('button');
      chip.className = 'zero-chip';
      chip.textContent = `t${idx + 1}=${zt.toFixed(2)}`;
      chip.addEventListener('click', () => {
        state.t = zt;
        tSlider.value = zt.toFixed(2);
        tLbl.textContent = zt.toFixed(2);
        renderActiveTab();
      });
      chipsBox.appendChild(chip);
    });

    // Tab 2 Lehmer controls
    document.querySelectorAll('.preset-lehmer').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.preset-lehmer').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.lehmerPreset = btn.dataset.preset;
        renderActiveTab();
      });
    });

    const dzSlider = document.getElementById('slider-delta-z');
    const dzLbl = document.getElementById('lbl-delta-z');
    dzSlider.addEventListener('input', () => {
      state.deltaZ = parseFloat(dzSlider.value);
      dzLbl.textContent = state.deltaZ.toFixed(4);
      renderActiveTab();
    });

    // Tab 2 Mertens controls
    const mSlider = document.getElementById('slider-mertens-x');
    const mLbl = document.getElementById('lbl-mertens-x');
    mSlider.addEventListener('input', () => {
      state.mertensMaxX = parseInt(mSlider.value, 10);
      mLbl.textContent = String(state.mertensMaxX);
      renderActiveTab();
    });

    // Tab 3 Primes controls
    const hSlider = document.getElementById('slider-harmonics');
    const hLbl = document.getElementById('lbl-harmonics');
    hSlider.addEventListener('input', () => {
      state.harmonics = parseInt(hSlider.value, 10);
      hLbl.textContent = `${state.harmonics} / 50`;
      renderActiveTab();
    });

    document.getElementById('toggle-rogue-zero').addEventListener('change', (e) => {
      state.rogueZero = e.target.checked;
      renderActiveTab();
    });

    document.getElementById('btn-animate-primes').addEventListener('click', () => {
      if (state.animatingPrimes) return;
      state.animatingPrimes = true;
      state.harmonics = 0;
      const step = () => {
        if (!state.animatingPrimes) return;
        hSlider.value = String(state.harmonics);
        hLbl.textContent = `${state.harmonics} / 50`;
        renderActiveTab();
        if (state.harmonics < 50) {
          state.harmonics += 1;
          setTimeout(step, 55);
        } else {
          state.animatingPrimes = false;
        }
      };
      step();
    });

    // Tab 4 Timeline
    renderTimeline();

    // LinkedIn Modal & PNG Export
    const modal = document.getElementById('linkedin-modal');
    const postArea = document.getElementById('linkedin-post-text');
    const copyFeedback = document.getElementById('copy-feedback');

    function setPost(key) {
      state.activePostKey = key;
      postArea.value = LINKEDIN_POSTS[key];
      document.querySelectorAll('.modal-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.post === key);
      });
    }

    document.getElementById('btn-linkedin-studio').addEventListener('click', () => {
      setPost(state.activePostKey);
      copyFeedback.textContent = '';
      modal.classList.remove('hidden');
    });

    document.getElementById('btn-close-modal').addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    document.querySelectorAll('.modal-tab').forEach((tab) => {
      tab.addEventListener('click', () => setPost(tab.dataset.post));
    });

    document.getElementById('btn-copy-post').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(postArea.value);
        copyFeedback.textContent = '✓ Copied to clipboard!';
      } catch {
        postArea.select();
        document.execCommand('copy');
        copyFeedback.textContent = '✓ Selected & copied!';
      }
    });

    document.getElementById('btn-export-png').addEventListener('click', exportPNGSnapshot);
    document.getElementById('btn-download-from-modal').addEventListener('click', exportPNGSnapshot);

    // Animation loop for Tab 1 play sweep
    function tick() {
      if (state.playingT && state.activeTab === 'tab-zeta') {
        state.t += state.speedT;
        if (state.t > 55) state.t = 0.5;
        tSlider.value = state.t.toFixed(2);
        tLbl.textContent = state.t.toFixed(2);
        renderActiveTab();
      }
      requestAnimationFrame(tick);
    }

    window.addEventListener('resize', () => requestAnimationFrame(renderActiveTab));
    renderActiveTab();
    requestAnimationFrame(tick);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
