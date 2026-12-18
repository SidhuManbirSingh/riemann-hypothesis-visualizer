const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

// Load math.js in a clean window shim
global.window = {};
require(path.join(ROOT, 'math.js'));
const RM = global.window.RiemannMath;

test('math.js: zeta vanishes on critical line zero t1 and stays non-zero off-line', () => {
  const onLine = RM.zeta(0.5, 14.134725142);
  const absOn = Math.hypot(onLine.re, onLine.im);
  assert.ok(absOn < 1e-7, `Expected |zeta(0.5, t1)| < 1e-7, got ${absOn}`);

  const offLine = RM.zeta(0.56, 14.134725142);
  const absOff = Math.hypot(offLine.re, offLine.im);
  assert.ok(absOff > 0.01, `Expected |zeta(0.56, t1)| > 0.01, got ${absOff}`);
});

test('math.js: hardyZ captures real Lehmer near-miss peak at t = 7005.0818', () => {
  const peak = RM.hardyZ(7005.0818);
  assert.ok(peak > 0.0038 && peak < 0.0041, `Unexpected Lehmer peak ${peak}`);
});

test('math.js: precomputeMertens computes M(100) === 1', () => {
  const { M } = RM.precomputeMertens(100);
  assert.equal(M[100], 1);
});

test('math.js: explicit formula approximates psiExact(30) with 50 zeros', () => {
  const exact = RM.psiExact(30);
  const approx = RM.psiExplicit(30, 50);
  assert.ok(Math.abs(exact - approx) < 0.5, `Diff too large: ${Math.abs(exact - approx)}`);
});

test('UI & repo: LinkedIn feature is completely removed from app files', () => {
  for (const file of ['index.html', 'styles.css', 'app.js']) {
    const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(
      /linkedin/i.test(content),
      false,
      `Found unexpected "linkedin" reference in ${file}`
    );
  }
});

test('Design system: strictly uses only the 3 colors + 1 subtle highlight', () => {
  const ALLOWED_HEX = new Set(['#0c0e12', '#eceef2', '#f59e0b', '#60a5fa']);
  const hexRegex = /#([0-9a-fA-F]{3,8})\b/g;

  for (const file of ['index.html', 'styles.css', 'app.js', 'og-preview.svg']) {
    const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const matches = content.match(hexRegex) || [];
    for (const hex of matches) {
      const normalized = hex.toLowerCase();
      assert.ok(
        ALLOWED_HEX.has(normalized),
        `Disallowed hex color ${hex} found in ${file}`
      );
    }
  }
});
