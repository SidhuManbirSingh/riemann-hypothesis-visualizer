# The Critical Line — Interactive Riemann Hypothesis Visualizer

An interactive, zero-dependency mathematical observatory demonstrating:
1. **Zeta Spiral & Critical Strip (`01`)** — Real-time Euler–Maclaurin $\zeta(\sigma + it)$ trajectory in the complex plane, $|\zeta(s)|$ waveform, and 2D Critical Strip intensity map.
2. **Why It's So Hard (`02`)** —
   - **Lehmer's Phenomenon:** Live Riemann–Siegel $Z(t)$ microscope around real near-miss pairs ($t \approx 7005.08$ and $t \approx 17143.80$) with an interactive perturbation slider $\Delta Z$ that splits zeros off $\sigma = 1/2$.
   - **The Mertens Conjecture Trap & Skewes' Number:** Live Möbius/Mertens $M(x)$ vs $\pm\sqrt{x}$ plotter showing why finite evidence up to billions of integers still failed past $\sim 10^{14}$.
3. **Prime Wave Synthesizer (`03`)** — Reconstructs the Chebyshev prime staircase $\psi(x)$ from the first 50 exact Riemann zeros, plus an **"Inject Rogue Off-Line Zero ($\sigma = 0.86$)"** toggle.
4. **Claimed Proofs & Nov 2026 Lean 4 Milestone (`04`)** — Interactive timeline & dependency architecture comparing historical failed claims (Stieltjes/Mertens, Rademacher, de Branges, Atiyah) against **Levent Alpöge & Claude's November 20, 2026 Lean 4 formalization** (17M lines $\to$ 300k compressed lines, certified by Lean FRO / Mathlib).
5. **Built-in LinkedIn Post Studio & 1600×900 PNG Exporter** — Ready for sharing.

## Run Locally

Because it is pure static HTML/CSS/JS with zero build steps, just open `index.html` or run any local static server:

```powershell
python -m http.server 8765
```

## $0 / Low-Cost Static Hosting Comparison

All heavy math runs client-side in JavaScript, so there is **no backend server** and **$0/month** hosting cost—even if a LinkedIn post goes viral:

| Host | Monthly Cost | Bandwidth / Limits | Best For |
| :--- | :--- | :--- | :--- |
| **GitHub Pages** *(Live)* | **$0** | 100 GB/month soft limit, automatic HTTPS | Direct Git-integrated static apps |
| **Cloudflare Pages** | **$0** | **Unlimited** bandwidth on free plan | High-traffic viral posts |
| **Vercel (Hobby)** | **$0** | 100 GB/month, global edge CDN | Non-commercial/personal demos |
| **Netlify Drop** | **$0** | 100 GB/month, drag-and-drop deploy | Instant no-CLI updates |
