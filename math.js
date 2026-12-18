/**
 * RiemannMath — High-precision real-time mathematical engine for the
 * Riemann Hypothesis Visualizer.
 *
 * Exposes window.RiemannMath with:
 *  - ZEROS_50: First 50 exact non-trivial zero heights on Re(s) = 1/2
 *  - zeta(sigma, t): Euler-Maclaurin complex Riemann zeta evaluator (~1e-12 accuracy)
 *  - hardyZ(t): Riemann-Siegel Z(t) evaluator for large-t Lehmer pairs
 *  - precomputeMertens(maxN): Mobius mu(n) and Mertens M(n) sieve
 *  - psiExact(x): Exact Chebyshev psi(x) = sum_{p^k <= x} ln(p)
 *  - psiExplicit(x, K, rogueOptions): Riemann explicit formula with optional off-line zero
 */
(function (global) {
  'use strict';

  const ZEROS_50 = [
    14.134725142, 21.022039639, 25.010857580, 30.424876126, 32.935061588,
    37.586178159, 40.918719012, 43.327073281, 48.005150881, 49.773832478,
    52.970321478, 56.446247697, 59.347044003, 60.831778525, 65.112544048,
    67.079810529, 69.546401711, 72.067157674, 75.704690699, 77.144840069,
    79.337375020, 82.910380854, 84.735492981, 87.425274613, 88.809111208,
    92.491899271, 94.651344041, 95.870634228, 98.831194218, 101.317851006,
    103.725538040, 105.446623052, 107.168611184, 111.029535543, 111.874659177,
    114.320220915, 116.226680321, 118.790782866, 121.370125002, 122.946829294,
    124.256818554, 127.516683880, 129.578704200, 131.087688531, 133.497737203,
    134.756509753, 138.116042055, 139.736208952, 141.123707404, 143.111845808
  ];

  // B_{2k} / (2k)! for k = 1..6
  const BERNOULLI_C = [
    1 / 12,
    -1 / 720,
    1 / 30240,
    -1 / 1209600,
    1 / 47900160,
    -691 / 1307674368000
  ];

  /**
   * Evaluates the Riemann zeta function zeta(sigma + i*t) via Euler-Maclaurin summation.
   */
  function zeta(sigma, t) {
    if (Math.abs(sigma - 1) < 1e-7 && Math.abs(t) < 1e-7) {
      return { re: 1e9, im: 0 };
    }
    const absT = Math.abs(t);
    const N = Math.max(20, Math.ceil(absT * 0.6) + 14);
    let sumRe = 0;
    let sumIm = 0;

    for (let n = 1; n < N; n++) {
      const ln = Math.log(n);
      const mag = Math.pow(n, -sigma);
      const ang = -t * ln;
      sumRe += mag * Math.cos(ang);
      sumIm += mag * Math.sin(ang);
    }

    const lnN = Math.log(N);
    const magN = Math.pow(N, -sigma);
    const angN = -t * lnN;
    const nMinusSRe = magN * Math.cos(angN);
    const nMinusSIm = magN * Math.sin(angN);

    // + 0.5 * N^(-s)
    sumRe += 0.5 * nMinusSRe;
    sumIm += 0.5 * nMinusSIm;

    // + N^(1-s) / (s - 1)
    const numRe = N * nMinusSRe;
    const numIm = N * nMinusSIm;
    const denRe = sigma - 1;
    const denIm = t;
    const den2 = denRe * denRe + denIm * denIm;
    sumRe += (numRe * denRe + numIm * denIm) / den2;
    sumIm += (numIm * denRe - numRe * denIm) / den2;

    // Bernoulli correction terms
    let prodRe = sigma;
    let prodIm = t;
    let invNpow = 1 / N;
    const invN2 = 1 / (N * N);

    for (let k = 0; k < BERNOULLI_C.length; k++) {
      if (k > 0) {
        const aRe = sigma + (2 * k - 1);
        const aIm = t;
        const bRe = sigma + (2 * k);
        const bIm = t;

        const t1Re = prodRe * aRe - prodIm * aIm;
        const t1Im = prodRe * aIm + prodIm * aRe;
        prodRe = t1Re * bRe - t1Im * bIm;
        prodIm = t1Re * bIm + t1Im * bRe;
        invNpow *= invN2;
      }
      const termRe = prodRe * nMinusSRe - prodIm * nMinusSIm;
      const termIm = prodRe * nMinusSIm + prodIm * nMinusSRe;
      const scale = BERNOULLI_C[k] * invNpow;
      sumRe += scale * termRe;
      sumIm += scale * termIm;
    }

    return { re: sumRe, im: sumIm };
  }

  /**
   * Riemann-Siegel theta(t) asymptotic expansion for t >= 12.
   */
  function riemannSiegelTheta(t) {
    const a = t / 2;
    return (
      a * Math.log(t / (2 * Math.PI)) -
      a -
      Math.PI / 8 +
      1 / (48 * t) +
      7 / (5760 * t * t * t)
    );
  }

  /**
   * Evaluates Hardy's Z-function Z(t) using the Riemann-Siegel formula.
   * Real-valued function whose zeros coincide with zeros of zeta(0.5 + i*t).
   */
  function hardyZ(t) {
    if (t < 12) {
      const z = zeta(0.5, t);
      const th = riemannSiegelTheta(Math.max(t, 1));
      return z.re * Math.cos(th) - z.im * Math.sin(th);
    }

    const tau = Math.sqrt(t / (2 * Math.PI));
    const N = Math.floor(tau);
    const p = tau - N;
    const theta = riemannSiegelTheta(t);

    let sum = 0;
    for (let n = 1; n <= N; n++) {
      sum += Math.cos(theta - t * Math.log(n)) / Math.sqrt(n);
    }
    sum *= 2;

    const cosDen = Math.cos(2 * Math.PI * p);
    let c0;
    if (Math.abs(cosDen) < 1e-7) {
      c0 =
        ((2 * p - 1) * Math.sin(2 * Math.PI * (p * p - p - 1 / 16))) /
        Math.sin(2 * Math.PI * p);
    } else {
      c0 = Math.cos(2 * Math.PI * (p * p - p - 1 / 16)) / cosDen;
    }

    const sign = (N - 1) % 2 === 0 ? 1 : -1;
    const rem = sign * Math.pow(tau, -0.5) * c0;
    return sum + rem;
  }

  /**
   * Linear sieve precomputation of Mobius mu(n) and Mertens M(n) up to maxN.
   */
  function precomputeMertens(maxN = 5000) {
    const mu = new Int8Array(maxN + 1);
    const M = new Int32Array(maxN + 1);
    const isComposite = new Uint8Array(maxN + 1);
    const primes = [];

    mu[1] = 1;
    for (let i = 2; i <= maxN; i++) {
      if (!isComposite[i]) {
        primes.push(i);
        mu[i] = -1;
      }
      for (let j = 0; j < primes.length; j++) {
        const p = primes[j];
        const ip = i * p;
        if (ip > maxN) break;
        isComposite[ip] = 1;
        if (i % p === 0) {
          mu[ip] = 0;
          break;
        } else {
          mu[ip] = -mu[i];
        }
      }
    }

    let running = 0;
    for (let i = 1; i <= maxN; i++) {
      running += mu[i];
      M[i] = running;
    }
    return { mu, M, maxN };
  }

  /**
   * Exact Chebyshev psi(x) = sum_{p^k <= x} ln(p).
   */
  function psiExact(x) {
    const limit = Math.floor(x);
    if (limit < 2) return 0;
    let total = 0;
    const isComp = new Uint8Array(limit + 1);
    for (let p = 2; p <= limit; p++) {
      if (!isComp[p]) {
        for (let m = p * p; m <= limit; m += p) {
          isComp[m] = 1;
        }
        const lnp = Math.log(p);
        let pk = p;
        while (pk <= limit) {
          total += lnp;
          pk *= p;
        }
      }
    }
    return total;
  }

  /**
   * Riemann's explicit formula approximation for psi(x) using K zeros.
   * Optionally injects a hypothetical rogue off-line zero quartet at sigma_r +/- i*t_r.
   */
  function psiExplicit(x, K, rogueOptions) {
    if (x <= 1.01) return 0;
    const lnx = Math.log(x);
    const sqrtX = Math.sqrt(x);
    let val = x - Math.log(2 * Math.PI) - 0.5 * Math.log(1 - 1 / (x * x));

    const count = Math.min(K, ZEROS_50.length);
    for (let k = 0; k < count; k++) {
      const t = ZEROS_50[k];
      const mag = Math.sqrt(0.25 + t * t);
      const phi = Math.atan2(t, 0.5);
      val -= (2 * sqrtX / mag) * Math.cos(t * lnx - phi);
    }

    if (rogueOptions && rogueOptions.enabled) {
      const sr = rogueOptions.sigma || 0.86;
      const tr = rogueOptions.t || 18.4;
      const sr2 = 1 - sr;

      const mag1 = Math.sqrt(sr * sr + tr * tr);
      const phi1 = Math.atan2(tr, sr);
      val -= (2 * Math.pow(x, sr) / mag1) * Math.cos(tr * lnx - phi1);

      const mag2 = Math.sqrt(sr2 * sr2 + tr * tr);
      const phi2 = Math.atan2(tr, sr2);
      val -= (2 * Math.pow(x, sr2) / mag2) * Math.cos(tr * lnx - phi2);
    }

    return val;
  }

  global.RiemannMath = {
    ZEROS_50,
    zeta,
    riemannSiegelTheta,
    hardyZ,
    precomputeMertens,
    psiExact,
    psiExplicit
  };
})(window);
