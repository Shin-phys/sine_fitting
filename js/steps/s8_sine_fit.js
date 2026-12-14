/* ステップ8：視線速度へのサインフィッティング
   A 手動 / B 3パラメータ自由（決まらない）/ C φ固定の直線フィット / D 模擬データ */
(function () {
  const App = window.App, K = App.K, F = () => App.fit;
  let PA, PR, PB, PC, PD;
  let view = 'zoom', A = 20, phi = 40, C = 0;
  let base = 'solstice', phiFix = 10.4, sA, sP, sC, sF;
  let span = 18, noise = 0.4, seed = 1;
  let prof = null;

  const used = () => App.state.days.filter((d) => d.use);
  const model = (t, a, p, c) => F().sineModel(t, a, p, c);
  const geoPhi = (b) => App.phiFromT0(App.t0Geo(b));

  /* ---- データが変わったら当てはめ直す ---- */
  function recalc() {
    const d = used();
    App.state.free = null; App.state.fixed = null; prof = null;
    if (d.length < 3) return;
    const t = d.map((x) => x.t), v = d.map((x) => x.v);
    App.state.free = F().sineFit3(t, v);
    const fx = F().sineFitFixed(t, v, phiFix);
    App.state.fixed = Object.assign(fx, { phi: phiFix, base });
    const As = Array.from({ length: 101 }, (_, i) => i);
    prof = { As, free: F().rssProfile(t, v, As, 'free'), fixed: F().rssProfile(t, v, As, 'fixed', phiFix) };
  }

  /* ---- A. 手で合わせる ---- */
  function xRange(d) {
    const t0 = Math.min(...d.map((x) => x.t)), t1 = Math.max(...d.map((x) => x.t));
    if (view === 'zoom') return [t0 - 3, t1 + 3];
    const mid = (t0 + t1) / 2; return [mid - 183, mid + 183];
  }
  function drawA() {
    const d = used();
    PA.fit();
    if (!d.length) return;
    const [x0, x1] = xRange(d), vs = d.map((x) => x.v);
    const y0 = view === 'zoom' ? Math.min(...vs) - 3 : -50, y1 = view === 'zoom' ? Math.max(...vs) + 3 : 70;
    PA.range(x0, x1, y0, y1).axes({ xlabel: view === 'zoom' ? '日数 t（2026年1月1日0時UTから）' : '日付', ylabel: '視線速度 v [km/s]', xfmt: view === 'year' ? (x) => App.mdOf(x) : undefined });
    if (view === 'year') PA.band(Math.min(...d.map((x) => x.t)) - 1, Math.max(...d.map((x) => x.t)) + 1, App.col('shade'));
    PA.fn((x) => model(x, A, phi, C), App.col('cos'), 2.5, null, 600);
    PA.pts(d.map((x) => x.t), vs, App.col('sin'), 4, d.map((x) => (Number.isFinite(x.ve) ? x.ve : 0)));
    // 残差
    const r = d.map((x) => x.v - model(x.t, A, phi, C)), S = r.reduce((s, x) => s + x * x, 0);
    const m = Math.max(1.5, ...r.map(Math.abs)) * 1.15;
    PR.fit().range(x0, x1, -m, m).axes({ ylabel: '残差', xfmt: view === 'year' ? (x) => App.mdOf(x) : undefined, ystep: App.niceStep(2 * m, 3) });
    const c = PR.ctx; c.strokeStyle = App.col('sin'); c.lineWidth = 2;
    PR.clip(() => d.forEach((x, i) => { c.beginPath(); c.moveTo(PR.X(x.t), PR.Y(0)); c.lineTo(PR.X(x.t), PR.Y(r[i])); c.stroke(); }));
    PR.pts(d.map((x) => x.t), r, App.col('sin'), 3);
    document.getElementById('r7S').textContent = S < 100 ? S.toFixed(2) : S.toFixed(0);
  }

  /* ---- B. 3つとも自由 ---- */
  function drawB() {
    PB.fit();
    const fr = App.state.free, el = document.getElementById('r7free');
    if (!fr || !prof) { el.textContent = 'データが3日分以上必要です'; return; }
    el.innerHTML = `<var>A</var> = ${fr.A.toFixed(1)} ± ${fr.sA.toFixed(1)} km/s　<var>φ</var> = ${fr.phi.toFixed(1)} ± ${fr.sPhi.toFixed(1)}°　<var>C</var> = ${fr.C.toFixed(1)} ± ${fr.sC.toFixed(1)} km/s`;
    const mn = Math.min(...prof.fixed, ...prof.free), top = Math.max(6 * mn, mn + 6);
    PB.range(0, 100, 0, top).axes({ xlabel: '振幅 A を決めたときの値 [km/s]', ylabel: 'S の最小値 [(km/s)²]' });
    PB.line(prof.As, prof.free, App.col('mute'), 3);
    PB.line(prof.As, prof.fixed, App.col('sin'), 3);
    PB.label('φ も自由（谷が平ら）', 95, prof.free[95] + top * 0.04, App.col('mute'), 'right');
    const fx = App.state.fixed;
    PB.vline(fx.A, App.col('sin'), 1.5, [4, 4], `φ固定：A = ${fx.A.toFixed(1)}`);
  }

  /* ---- C. φ 固定の直線フィット ---- */
  function drawC() {
    PC.fit();
    const fx = App.state.fixed, el = document.getElementById('r7fix');
    if (!fx) { el.textContent = ''; return; }
    const d = used(), x = fx.x, v = d.map((q) => q.v);
    const xa = Math.min(...x), xb = Math.max(...x), pad = Math.max(0.03, (xb - xa) * 0.15);
    const lo = Math.min(...v), hi = Math.max(...v);
    PC.range(xa - pad, xb + pad, lo - 2, hi + 2).axes({ xlabel: 'x = sin(360° × t / 365.25 + φ)', ylabel: '視線速度 v [km/s]', xfmt: (q) => q.toFixed(2) });
    PC.fn((q) => fx.A * q + fx.C, App.col('cos'), 2.5);
    PC.pts(x, v, App.col('sin'), 4.5);
    PC.label(`傾き A = ${fx.A.toFixed(2)} km/s`, xa - pad * 0.6, hi + 1.2, App.col('cos'), 'left', 'middle');
    el.innerHTML = `<span><var>φ</var> = <b>${fx.phi.toFixed(1)}°</b></span><span class="c-cos"><var>A</var> = <b>${fx.A.toFixed(2)} ± ${fx.sA.toFixed(2)}</b> km/s</span><span><var>C</var> = ${fx.C.toFixed(2)} ± ${fx.sC.toFixed(2)} km/s</span><span><var>S</var> = ${fx.rss.toFixed(2)}</span><span>1日あたりのばらつき ${fx.s.toFixed(2)} km/s</span>`;
  }

  /* ---- D. 模擬データ ---- */
  function drawD() {
    const truth = { A: K.VE * Math.cos(App.rad(K.BETA_S)), phi: geoPhi('solstice'), C: 12.4 };
    const r = App.rng(seed * 9973), ts = [], vs = [], tStart = App.tOf(2026, 11, 25, 16, 20);
    for (let k = 0; k < span; k++) { const t = tStart + k * 0.99727; ts.push(t); vs.push(model(t, truth.A, truth.phi, truth.C) + noise * r.n()); }
    const fr = F().sineFit3(ts, vs);
    PD.fit().range(tStart - 8, tStart + 372, -45, 70).axes({ xlabel: '日付', ylabel: 'v [km/s]', xfmt: (x) => App.mdOf(x), ystep: 20 });
    PD.band(tStart - 0.5, ts[ts.length - 1] + 0.5, App.col('shade'));
    PD.fn((x) => model(x, truth.A, truth.phi, truth.C), App.col('mute'), 2, [6, 5]);
    PD.fn((x) => model(x, fr.A, fr.phi, fr.C), App.col('cos'), 2.5);
    PD.pts(ts, vs, App.col('sin'), span > 120 ? 1.8 : 2.8);
    PD.label('点線：本当の曲線　実線：当てはめた曲線', tStart + 360, 62, App.col('ink'), 'right', 'middle');
    const good = fr.sA < 1;
    document.getElementById('r7sim').innerHTML = `<span class="c-cos"><var>A</var> = <b>${fr.A.toFixed(1)} ± ${fr.sA.toFixed(1)}</b> km/s</span><span><var>φ</var> = ${fr.phi.toFixed(1)} ± ${fr.sPhi.toFixed(1)}°</span><span><var>C</var> = ${fr.C.toFixed(1)} ± ${fr.sC.toFixed(1)} km/s</span><span class="${good ? 'c-ok' : 'c-sin'}">${good ? 'A が ±1 km/s 以内で決まっている' : 'A がまだよく決まらない'}</span>`;
  }

  function drawAll() { drawA(); drawB(); drawC(); drawD(); }

  function setBase(b) {
    base = b;
    document.querySelectorAll('#ph7 button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.b === b));
    sF.el.disabled = b !== 'manual';
    if (b !== 'manual') sF.set(+geoPhi(b).toFixed(1)); else { recalc(); drawAll(); }
  }

  App.steps.s8 = {
    init() {
      PA = new App.Plot(document.getElementById('cv7a'));
      PR = new App.Plot(document.getElementById('cv7r'), { t: 8, b: 26 });
      PB = new App.Plot(document.getElementById('cv7b'));
      PC = new App.Plot(document.getElementById('cv7c'));
      PD = new App.Plot(document.getElementById('cv7d'));
      sA = App.bindRange('s7A', (v) => v.toFixed(1), (v) => { A = v; PA.w && drawA(); });
      sP = App.bindRange('s7P', (v) => v.toFixed(1) + '°', (v) => { phi = v; PA.w && drawA(); });
      sC = App.bindRange('s7C', (v) => v.toFixed(1), (v) => { C = v; PA.w && drawA(); });
      sF = App.bindRange('s7F', (v) => v.toFixed(1) + '°', (v) => { phiFix = v; recalc(); if (PC.w) { drawB(); drawC(); } });
      App.bindRange('s7D', (v) => v + ' 日', (v) => { span = v; PD.w && drawD(); });
      App.bindRange('s7N', (v) => '±' + v.toFixed(1), (v) => { noise = v; PD.w && drawD(); });
      document.getElementById('n7').addEventListener('click', () => { seed++; drawD(); });
      document.getElementById('m7').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return; view = b.dataset.m;
        document.querySelectorAll('#m7 button').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawA();
      });
      document.getElementById('g7').addEventListener('click', () => sP.set(+geoPhi('solstice').toFixed(1)));
      document.getElementById('a7').addEventListener('click', () => {
        const d = used(); if (d.length < 2) return;
        const r = F().sineFitFixed(d.map((x) => x.t), d.map((x) => x.v), phi);
        sA.set(Math.max(0, Math.min(60, +r.A.toFixed(1)))); sC.set(Math.max(-40, Math.min(40, +r.C.toFixed(1))));
      });
      document.getElementById('ph7').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setBase(b.dataset.b); });
      setBase('solstice');
      [PA, PR, PB, PC, PD].forEach((p) => App.watch(p.c, () => { if (p === PA || p === PR) drawA(); else if (p === PB) drawB(); else if (p === PC) drawC(); else drawD(); }));
    },
    recalc,
    show() { drawAll(); }
  };
})();
