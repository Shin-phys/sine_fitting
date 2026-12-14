/* フィッティングの計算部分
   - linfit   : 直線 y = a x + b の最小二乗法
   - lm       : 非線形の最小二乗法（レーベンバーグ・マーカート法）
   - gaussFit : スペクトルにガウス関数＋一次のベースラインを当てはめる
   - sineFit3 : v = A sin(360°t/T + φ) + C の A, φ, C をすべて自由にして当てはめる
   - sineFitFixed : φ を固定して A, C だけを決める（直線の当てはめと同じ） */
(function () {
  const App = window.App;

  /* 逆行列（ガウス・ジョルダン法） */
  function inv(M) {
    const n = M.length, A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      const d = A[i][i];
      if (Math.abs(d) < 1e-300) return null;
      for (let j = 0; j < 2 * n; j++) A[i][j] /= d;
      for (let r = 0; r < n; r++) if (r !== i) {
        const f = A[r][i];
        for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[i][j];
      }
    }
    return A.map((r) => r.slice(n));
  }

  /* 直線の最小二乗法 */
  function linfit(x, y) {
    const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
    const a = sxy / sxx, b = my - a * mx;
    let rss = 0;
    for (let i = 0; i < n; i++) rss += (y[i] - a * x[i] - b) ** 2;
    const s = Math.sqrt(rss / Math.max(1, n - 2));
    return { a, b, sa: s / Math.sqrt(sxx), sb: s * Math.sqrt(1 / n + (mx * mx) / sxx), rss, s, mx, my, sxx, sxy, n };
  }

  /* レーベンバーグ・マーカート法 */
  function lm(model, p0, xs, ys, opt = {}) {
    let p = p0.slice(), lam = 1e-3;
    const n = xs.length, m = p.length, maxIt = opt.maxIt || 200;
    const resid = (q) => { let s = 0; for (let i = 0; i < n; i++) s += (ys[i] - model(xs[i], q)) ** 2; return s; };
    let S = resid(p), JtJ, Jtr;
    const build = () => {
      JtJ = Array.from({ length: m }, () => Array(m).fill(0)); Jtr = Array(m).fill(0);
      for (let i = 0; i < n; i++) {
        const f0 = model(xs[i], p), r = ys[i] - f0, g = [];
        for (let k = 0; k < m; k++) {
          const h = (Math.abs(p[k]) + 1e-6) * 1e-6, q = p.slice(); q[k] += h;
          g.push((model(xs[i], q) - f0) / h);
        }
        for (let a = 0; a < m; a++) { Jtr[a] += g[a] * r; for (let b = 0; b < m; b++) JtJ[a][b] += g[a] * g[b]; }
      }
    };
    build();
    for (let it = 0; it < maxIt; it++) {
      const Aug = JtJ.map((r, i) => r.map((v, j) => (i === j ? v * (1 + lam) + 1e-12 : v)));
      const Ai = inv(Aug); if (!Ai) break;
      const dp = Ai.map((r) => r.reduce((s, v, j) => s + v * Jtr[j], 0));
      const q = p.map((v, k) => v + dp[k]), Sq = resid(q);
      if (Sq < S) {
        const rel = (S - Sq) / (S + 1e-300);
        p = q; S = Sq; lam = Math.max(lam / 5, 1e-12); build();
        if (rel < 1e-12) break;
      } else { lam *= 8; if (lam > 1e12) break; }
    }
    const ci = inv(JtJ), s2 = S / Math.max(1, n - m);
    const err = ci ? ci.map((r, i) => Math.sqrt(Math.max(0, r[i] * s2))) : p.map(() => NaN);
    return { p, err, rss: S, cov: ci ? ci.map((r) => r.map((v) => v * s2)) : null };
  }

  /* ガウス関数（ベースライン付き） f[MHz] */
  const gauss = (f, p) => p[0] * Math.exp(-((f - p[1]) ** 2) / (2 * p[2] * p[2])) + p[3] + p[4] * (f - 1420.4);

  /* スペクトル1本のピーク周波数を決める
     halfWidth: 山の位置から±何MHzの範囲を使うか */
  function gaussFit(f, y, halfWidth = 0.3) {
    // 3点移動平均で一番高い所を探す（両端の盛り上がりは除く）
    const n = f.length; let best = -1, bi = 0;
    for (let i = 8; i < n - 8; i++) {
      const s = (y[i - 1] + y[i] + y[i + 1]) / 3;
      if (s > best) { best = s; bi = i; }
    }
    const fc = f[bi], xs = [], ys = [];
    for (let i = 0; i < n; i++) if (Math.abs(f[i] - fc) <= halfWidth) { xs.push(f[i]); ys.push(y[i]); }
    const r = lm(gauss, [best, fc, 0.06, 0, 0], xs, ys);
    r.p[2] = Math.abs(r.p[2]);
    return { a: r.p[0], mu: r.p[1], sigma: r.p[2], b0: r.p[3], b1: r.p[4], muErr: r.err[1], rss: r.rss, xs, ys, fc, p: r.p, ok: Number.isFinite(r.p[1]) };
  }

  /* サインモデル（t: 日, φ: 度） */
  const T = () => App.K.T;
  const sineModel = (t, A, phiDeg, C, Tp = T()) => A * Math.sin(App.rad((360 * t) / Tp + phiDeg)) + C;

  /* φ固定：x = sin(360°t/T + φ) とおけば v = A x + C の直線 */
  function sineFitFixed(t, v, phiDeg, Tp = T()) {
    const x = t.map((ti) => Math.sin(App.rad((360 * ti) / Tp + phiDeg)));
    const r = linfit(x, v);
    return { A: r.a, C: r.b, sA: r.sa, sC: r.sb, rss: r.rss, s: r.s, x, lin: r };
  }

  /* A, φ, C すべて自由（いくつかの出発点から始めて一番よいもの） */
  function sineFit3(t, v, Tp = T()) {
    const model = (ti, p) => p[0] * Math.sin(App.rad((360 * ti) / Tp + p[1])) + p[2];
    let best = null;
    for (let ph = -180; ph < 180; ph += 30) {
      const g = sineFitFixed(t, v, ph, Tp);
      const r = lm(model, [g.A, ph, g.C], t, v);
      if (!best || r.rss < best.rss) best = r;
    }
    let [A, ph, C] = best.p;
    if (A < 0) { A = -A; ph += 180; }
    return { A, phi: App.wrap180(ph), C, sA: best.err[0], sPhi: best.err[1], sC: best.err[2], rss: best.rss };
  }

  /* 「A をこの値に決めたら、どこまでずれを小さくできるか」（プロファイル） */
  function rssProfile(t, v, Alist, mode, phiFixed, Tp = T()) {
    const n = t.length, out = [];
    const rssFor = (A, ph) => {
      let m = 0; const s = t.map((ti) => A * Math.sin(App.rad((360 * ti) / Tp + ph)));
      for (let i = 0; i < n; i++) m += v[i] - s[i]; m /= n;
      let r = 0; for (let i = 0; i < n; i++) r += (v[i] - s[i] - m) ** 2; return r;
    };
    for (const A of Alist) {
      if (mode === 'fixed') out.push(rssFor(A, phiFixed));
      else { let b = Infinity; for (let ph = -180; ph < 180; ph += 1) b = Math.min(b, rssFor(A, ph)); out.push(b); }
    }
    return out;
  }

  App.fit = { inv, linfit, lm, gauss, gaussFit, sineModel, sineFitFixed, sineFit3, rssProfile };
})();
