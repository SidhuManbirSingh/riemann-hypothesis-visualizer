/**
 * Interactive Visual Essay — Why the Riemann Hypothesis Is So Hard
 * Strict 60-30-10 + 1 subtle highlight palette:
 *   #0c0e12 (Base), #eceef2 (Structure/Text), #f59e0b (Focus), #60a5fa (Subtle Highlight)
 */
(function () {
  'use strict';

  const RM = window.RiemannMath;

  const COLOR = {
    bg: '#0c0e12',
    fg: '#eceef2',
    focus: '#f59e0b',
    highlight: '#60a5fa'
  };

  const state = {
    activeTab: 'scene-balance',
    sigma: 0.5,
    t: 37.59,
    playingT: false,
    trapMode: 'lehmer', // 'lehmer' | 'mertens'
    deltaZ: 0.0,
    harmonics: 25,
    rogueZero: false,
    animatingPrimes: false,
    selectedMilestone: 4 // Nov 2026 Lean 4
  };

  const mertensData = RM.precomputeMertens(3000);

  function setupHiDPICanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(120, Math.floor(rect.width));
    const h = Math.max(80, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function clearStage(ctx, w, h) {
    ctx.fillStyle = COLOR.bg;
    ctx.fillRect(0, 0, w, h);
  }

  // ---------- SCENE 1: THE BALANCE LINE ----------
  function drawBalanceScene() {
    const canvas = document.getElementById('canvas-spiral');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearStage(ctx, w, h);

    const cx = w * 0.48;
    const cy = h * 0.52;
    const scale = Math.min(w, h) * 0.155;

    // Quiet reference rings & axes
    ctx.strokeStyle = 'rgba(236, 238, 242, 0.09)';
    ctx.lineWidth = 1;
    [1, 2].forEach((r) => {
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

    // Target (0,0)
    ctx.strokeStyle = COLOR.focus;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(236, 238, 242, 0.55)';
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillText('Target (0, 0)', cx + 12, cy - 10);

    // Trajectory
    const tEnd = state.t;
    const tStart = Math.max(0.5, tEnd - 15);
    const steps = 260;
    const onLine = Math.abs(state.sigma - 0.5) < 0.006;

    for (let i = 0; i < steps; i++) {
      const t0 = tStart + ((tEnd - tStart) * i) / steps;
      const t1 = tStart + ((tEnd - tStart) * (i + 1)) / steps;
      const z0 = RM.zeta(state.sigma, t0);
      const z1 = RM.zeta(state.sigma, t1);
      const alpha = 0.08 + 0.92 * (i / steps);

      ctx.strokeStyle = onLine
        ? `rgba(245, 158, 11, ${alpha.toFixed(2)})`
        : `rgba(96, 165, 250, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.5 + 1.5 * (i / steps);
      ctx.beginPath();
      ctx.moveTo(cx + z0.re * scale, cy - z0.im * scale);
      ctx.lineTo(cx + z1.re * scale, cy - z1.im * scale);
      ctx.stroke();
    }

    // Current point
    const zNow = RM.zeta(state.sigma, tEnd);
    const tx = cx + zNow.re * scale;
    const ty = cy - zNow.im * scale;
    const absZ = Math.hypot(zNow.re, zNow.im);

    ctx.fillStyle = onLine ? COLOR.focus : COLOR.highlight;
    ctx.beginPath();
    ctx.arc(tx, ty, 6, 0, Math.PI * 2);
    ctx.fill();

    document.getElementById('val-sigma').textContent = state.sigma.toFixed(3);
    document.getElementById('val-t').textContent = state.t.toFixed(2);
    document.getElementById('val-absz').textContent = absZ.toFixed(3);
  }

  // ---------- SCENE 2: THE NEAR-MISS TRAP ----------
  function drawTrapScene() {
    const canvas = document.getElementById('canvas-trap');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearStage(ctx, w, h);

    if (state.trapMode === 'lehmer') {
      const tCenter = 7005.0818;
      const span = 0.045;
      const peakThreshold = 0.00393;
      const broken = state.deltaZ < -peakThreshold;

      // Left 68%: Zoomed Z(t) wave
      const splitX = Math.floor(w * 0.68);
      const padL = 56;
      const padR = 24;
      const padT = 36;
      const padB = 36;
      const pw = splitX - padL - padR;
      const ph = h - padT - padB;
      const y0 = padT + ph * 0.52;
      const yMax = 0.008;

      // Zero line
      ctx.strokeStyle = 'rgba(236, 238, 242, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + pw, y0);
      ctx.stroke();

      ctx.fillStyle = 'rgba(236, 238, 242, 0.55)';
      ctx.font = '12px JetBrains Mono, monospace';
      ctx.fillText('0.000', 10, y0 + 4);
      ctx.fillText(`Peak = ${(peakThreshold + state.deltaZ).toFixed(4)}`, padL, 24);

      // Wave curve
      ctx.strokeStyle = COLOR.focus;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const samples = 200;
      for (let i = 0; i <= samples; i++) {
        const tv = tCenter - span + (2 * span * i) / samples;
        const zv = RM.hardyZ(tv) + state.deltaZ;
        const x = padL + (i / samples) * pw;
        const y = y0 - (zv / yMax) * (ph * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Divider
      ctx.strokeStyle = 'rgba(236, 238, 242, 0.1)';
      ctx.beginPath();
      ctx.moveTo(splitX, 20);
      ctx.lineTo(splitX, h - 20);
      ctx.stroke();

      // Right 32%: Critical line & zero splitting
      const lineX = splitX + (w - splitX) * 0.5;
      const cy = h * 0.52;
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.6)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lineX, 42);
      ctx.lineTo(lineX, h - 42);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(236, 238, 242, 0.65)';
      ctx.textAlign = 'center';
      ctx.fillText('σ = 0.50', lineX, 28);

      if (!broken) {
        const ratio = Math.max(0.06, Math.sqrt((peakThreshold + state.deltaZ) / peakThreshold));
        const dy = 48 * ratio;
        [cy - dy, cy + dy].forEach((zy) => {
          ctx.fillStyle = COLOR.focus;
          ctx.beginPath();
          ctx.arc(lineX, zy, 7, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(236, 238, 242, 0.65)';
        ctx.fillText('2 zeros on line', lineX, h - 18);
      } else {
        const excess = Math.abs(state.deltaZ) - peakThreshold;
        const dx = Math.min((w - splitX) * 0.34, 18 + Math.sqrt(excess * 1000) * 28);
        [lineX - dx, lineX + dx].forEach((zx) => {
          ctx.fillStyle = COLOR.focus;
          ctx.beginPath();
          ctx.arc(zx, cy, 8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = COLOR.focus;
        ctx.fillText('Split off-line!', lineX, h - 18);
      }
      ctx.textAlign = 'left';

      const statusEl = document.getElementById('lehmer-status');
      if (statusEl) {
        if (broken) {
          statusEl.className = 'inline-status broken';
          statusEl.textContent = 'Split off-line — Hypothesis broken (two zeros left σ = 0.50)';
        } else {
          statusEl.className = 'inline-status';
          statusEl.textContent = 'On the line — 2 distinct zeros on σ = 0.50';
        }
      }
    } else {
      // Mertens mode
      const maxX = 3000;
      const M = mertensData.M;
      const padL = 56;
      const padR = 24;
      const padT = 36;
      const padB = 42;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const y0 = padT + ph * 0.5;
      const yMax = Math.sqrt(maxX) * 1.15;

      // Zero axis
      ctx.strokeStyle = 'rgba(236, 238, 242, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + pw, y0);
      ctx.stroke();

      // +/- sqrt(x) envelope (Amber focus)
      ctx.strokeStyle = COLOR.focus;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      [1, -1].forEach((sign) => {
        ctx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const xv = 1 + ((maxX - 1) * i) / 180;
          const x = padL + (xv / maxX) * pw;
          const y = y0 - (sign * Math.sqrt(xv) / yMax) * (ph * 0.45);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // M(x) (Highlight steel blue)
      ctx.strokeStyle = COLOR.highlight;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const step = 4;
      for (let n = 1; n <= maxX; n += step) {
        const x = padL + (n / maxX) * pw;
        const y = y0 - (M[n] / yMax) * (ph * 0.45);
        if (n === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = 'rgba(236, 238, 242, 0.78)';
      ctx.font = '12px JetBrains Mono, monospace';
      ctx.fillText('M(x) stays safely inside ±√x for billions of numbers — yet breaks past 10¹⁴ (disproved 1985)', padL, 24);
    }
  }

  // ---------- SCENE 3: PRIMES FROM WAVES ----------
  function drawPrimesScene() {
    const canvas = document.getElementById('canvas-primes');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearStage(ctx, w, h);

    const xMin = 2;
    const xMax = 45;
    const padL = 48;
    const padR = 24;
    const padT = 32;
    const padB = 38;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const yMax = 52;
    const rogue = { enabled: state.rogueZero, sigma: 0.86, t: 18.4 };

    // Subtle prime tick labels along bottom
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43];
    ctx.font = '11px JetBrains Mono, monospace';
    primes.forEach((p) => {
      const px = padL + ((p - xMin) / (xMax - xMin)) * pw;
      ctx.strokeStyle = 'rgba(236, 238, 242, 0.06)';
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + ph);
      ctx.stroke();
      ctx.fillStyle = 'rgba(236, 238, 242, 0.48)';
      ctx.textAlign = 'center';
      ctx.fillText(String(p), px, padT + ph + 18);
    });
    ctx.textAlign = 'left';

    // Exact prime staircase (subtle highlight blue)
    ctx.strokeStyle = COLOR.highlight;
    ctx.lineWidth = 2;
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

    // Zero-wave sum (amber focus)
    ctx.strokeStyle = COLOR.focus;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const xv = xMin + ((xMax - xMin) * i) / samples;
      const yv = RM.psiExplicit(xv, state.harmonics, rogue);
      const x = padL + ((xv - xMin) / (xMax - xMin)) * pw;
      const y = padT + ph - (yv / yMax) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(236, 238, 242, 0.78)';
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillText(
      state.rogueZero
        ? `Blue: True Primes | Amber: ${state.harmonics} Waves + ROGUE ZERO (σ=0.86) veering off!`
        : `Blue: True Primes | Amber: Sum of ${state.harmonics} Zero-Waves`,
      padL,
      20
    );
  }

  // ---------- SCENE 4: WHY 17M LINES? ----------
  const MILESTONES = [
    {
      year: '1897',
      title: "Mertens' Shortcut",
      tag: 'DISPROVED IN 1985',
      summary:
        'Franz Mertens conjectured a clean square-root bound that would have proved the Riemann Hypothesis in one stroke. Every computer check up to billions passed—yet in 1985 it was proved false past 10¹⁴.'
    },
    {
      year: '1945',
      title: "Rademacher's Sign Slip",
      tag: 'WITHDRAWN',
      summary:
        'Hans Rademacher announced a proof that even reached Time Magazine. Before publication, Carl Ludwig Siegel caught a subtle complex-plane branch error that broke the argument.'
    },
    {
      year: '2000',
      title: "de Branges' Barrier",
      tag: 'COUNTEREXAMPLED',
      summary:
        'Louis de Branges proposed an elegant Hilbert-space positivity framework, but Conrey and Li proved in 2000 that the zeta function violates the required positivity condition.'
    },
    {
      year: '2018',
      title: "Atiyah's Attempt",
      tag: 'UNBRIDGED GAPS',
      summary:
        'Sir Michael Atiyah presented a short proof by contradiction using a smooth "Todd function." Reviewers quickly found unbridged logical leaps in its analytic behavior.'
    },
    {
      year: 'Nov 2026',
      title: 'Alpöge & Claude (Lean 4)',
      tag: 'LEAN 4 KERNEL VERIFIED',
      summary:
        'Instead of prose with hidden leaps, Levent Alpöge and Claude produced 17 million lines of formal Lean 4 code (later compressed to ~300k lines by Luke Sernau), adapting Weil’s geometric techniques to whole numbers. The Lean kernel certified zero errors on Nov 21, 2026, while human peer digestion continues for Clay Millennium review.'
    }
  ];

  function renderMilestones() {
    const listEl = document.getElementById('milestone-list');
    const cardEl = document.getElementById('milestone-detail-card');
    if (!listEl || !cardEl) return;

    listEl.innerHTML = '';
    MILESTONES.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.className = `milestone-item${idx === state.selectedMilestone ? ' active' : ''}`;
      btn.innerHTML = `<span class="m-year">${m.year}</span><span class="m-title">${m.title}</span>`;
      btn.addEventListener('click', () => {
        state.selectedMilestone = idx;
        renderMilestones();
      });
      listEl.appendChild(btn);
    });

    const cur = MILESTONES[state.selectedMilestone];
    cardEl.innerHTML = `
      <span class="detail-tag">${cur.year} • ${cur.tag}</span>
      <h3>${cur.title}</h3>
      <p>${cur.summary}</p>
    `;
  }

  function drawProofFlow() {
    const canvas = document.getElementById('canvas-proof-flow');
    if (!canvas) return;
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    clearStage(ctx, w, h);

    const nodes = [
      { x: w * 0.14, label: 'Weil Geometry', sub: 'Finite Fields' },
      { x: w * 0.38, label: 'Theta & Twists', sub: 'Prime Sums' },
      { x: w * 0.63, label: 'Lean 4 Kernel', sub: '17M → 300k lines' },
      { x: w * 0.87, label: 'Human Review', sub: 'Clay Institute' }
    ];

    const cy = h * 0.5;
    const bw = Math.min(138, w * 0.21);
    const bh = 62;

    ctx.lineWidth = 1.6;
    for (let i = 0; i < nodes.length - 1; i++) {
      ctx.strokeStyle = i === 2 ? 'rgba(96, 165, 250, 0.55)' : 'rgba(245, 158, 11, 0.55)';
      if (i === 2) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(nodes[i].x + bw / 2, cy);
      ctx.lineTo(nodes[i + 1].x - bw / 2, cy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    nodes.forEach((n, idx) => {
      ctx.fillStyle = COLOR.bg;
      ctx.strokeStyle = idx === 2 ? COLOR.focus : 'rgba(236, 238, 242, 0.25)';
      ctx.lineWidth = idx === 2 ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.roundRect(n.x - bw / 2, cy - bh / 2, bw, bh, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = COLOR.fg;
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillText(n.label, n.x, cy - 4);
      ctx.fillStyle = idx === 2 ? COLOR.focus : COLOR.highlight;
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(n.sub, n.x, cy + 15);
    });
    ctx.textAlign = 'left';
  }

  function renderActiveScene() {
    if (state.activeTab === 'scene-balance') drawBalanceScene();
    else if (state.activeTab === 'scene-nearmiss') drawTrapScene();
    else if (state.activeTab === 'scene-primes') drawPrimesScene();
    else if (state.activeTab === 'scene-proofs') drawProofFlow();
  }

  function init() {
    // Chapter navigation
    document.querySelectorAll('.chapter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.chapter-btn').forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.scene').forEach((s) => s.classList.remove('active'));
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        state.activeTab = btn.dataset.tab;
        document.getElementById(state.activeTab).classList.add('active');
        requestAnimationFrame(renderActiveScene);
      });
    });

    // Scene 1 controls
    const sSlider = document.getElementById('slider-sigma');
    const tSlider = document.getElementById('slider-t');
    const sLbl = document.getElementById('lbl-sigma');
    const tLbl = document.getElementById('lbl-t');

    sSlider.addEventListener('input', () => {
      state.sigma = parseFloat(sSlider.value);
      sLbl.textContent = state.sigma.toFixed(3);
      renderActiveScene();
    });

    tSlider.addEventListener('input', () => {
      state.t = parseFloat(tSlider.value);
      tLbl.textContent = state.t.toFixed(2);
      renderActiveScene();
    });

    document.getElementById('btn-on-line').addEventListener('click', () => {
      state.sigma = 0.5;
      sSlider.value = '0.5';
      sLbl.textContent = '0.500';
      renderActiveScene();
    });

    document.getElementById('btn-off-line').addEventListener('click', () => {
      state.sigma = 0.56;
      sSlider.value = '0.56';
      sLbl.textContent = '0.560';
      renderActiveScene();
    });

    const playBtn = document.getElementById('btn-play-t');
    playBtn.addEventListener('click', () => {
      state.playingT = !state.playingT;
      playBtn.textContent = state.playingT ? 'Pause' : 'Play';
    });

    // Scene 2 mode & controls
    const lehmerControls = document.getElementById('lehmer-controls');
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.trapMode = btn.dataset.mode;
        lehmerControls.style.display = state.trapMode === 'lehmer' ? '' : 'none';
        renderActiveScene();
      });
    });

    const dzSlider = document.getElementById('slider-delta-z');
    const dzLbl = document.getElementById('lbl-delta-z');
    dzSlider.addEventListener('input', () => {
      state.deltaZ = parseFloat(dzSlider.value);
      dzLbl.textContent = state.deltaZ.toFixed(4);
      renderActiveScene();
    });

    // Scene 3 controls
    const hSlider = document.getElementById('slider-harmonics');
    const hLbl = document.getElementById('lbl-harmonics');
    hSlider.addEventListener('input', () => {
      state.harmonics = parseInt(hSlider.value, 10);
      hLbl.textContent = `${state.harmonics} / 50`;
      renderActiveScene();
    });

    document.getElementById('toggle-rogue-zero').addEventListener('change', (e) => {
      state.rogueZero = e.target.checked;
      renderActiveScene();
    });

    document.getElementById('btn-animate-primes').addEventListener('click', () => {
      if (state.animatingPrimes) return;
      state.animatingPrimes = true;
      state.harmonics = 0;
      const step = () => {
        if (!state.animatingPrimes) return;
        hSlider.value = String(state.harmonics);
        hLbl.textContent = `${state.harmonics} / 50`;
        renderActiveScene();
        if (state.harmonics < 50) {
          state.harmonics += 1;
          setTimeout(step, 55);
        } else {
          state.animatingPrimes = false;
        }
      };
      step();
    });

    // Scene 4 milestones
    renderMilestones();

    // Animation loop for Scene 1 Play
    function tick() {
      if (state.playingT && state.activeTab === 'scene-balance') {
        state.t += 0.05;
        if (state.t > 52) state.t = 10;
        tSlider.value = state.t.toFixed(2);
        tLbl.textContent = state.t.toFixed(2);
        renderActiveScene();
      }
      requestAnimationFrame(tick);
    }

    window.addEventListener('resize', () => requestAnimationFrame(renderActiveScene));
    renderActiveScene();
    requestAnimationFrame(tick);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
