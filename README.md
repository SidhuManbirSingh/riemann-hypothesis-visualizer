# Why the Riemann Hypothesis Is So Hard

A minimalist, eye-tracking-friendly interactive visual essay exploring:
1. **01 The Balance Line** — Watch the Euler–Maclaurin $\zeta(\sigma + it)$ spiral thread through $(0, 0)$ on $\sigma = 0.50$, and miss when shifted off-line.
2. **02 The Near-Miss Trap** — Inspect a real Lehmer near-miss pair ($t \approx 7005.08$, peak $+0.0039$) and the Mertens Conjecture illusion ($M(x)$ vs $\pm\sqrt{x}$).
3. **03 Primes From Waves** — Reconstruct the Chebyshev prime staircase $\psi(x)$ from up to 50 exact Riemann zeros, or simulate one off-line zero ($\sigma = 0.86$).
4. **04 Why 17M Lines?** — Contrast famous failed proof attempts against Levent Alpöge & Claude's November 2026 Lean 4 formalization.

## Design System
- **Strict 60-30-10 + 1 Subtle Highlight Palette:** `#0c0e12` (dark base), `#eceef2` (typography & structure), `#f59e0b` (amber focus), `#60a5fa` (subtle steel-blue reference highlight).
- **Zero-dependency static site:** Runs client-side in HTML5 Canvas + vanilla JS, hosted at **$0/month** on GitHub Pages.

## Run Locally & Test

```powershell
# Run the built-in Node test suite (no npm install required)
node --test

# Serve locally
python -m http.server 8765
```
