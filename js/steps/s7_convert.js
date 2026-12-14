/* ステップ7：ピーク周波数 → 視線速度に変換して、日付順にプロット */
(function () {
  const App = window.App, K = App.K;
  let PF, PV, sel = 0;

  const days = () => App.state.days.filter((d) => d.use);

  function drawOne(P, ys, errs, ylabel, yfmt) {
    const d = days(), ts = d.map((x) => x.t);
    P.fit();
    if (!d.length) return;
    const lo = Math.min(...ys.map((y, i) => y - errs[i])), hi = Math.max(...ys.map((y, i) => y + errs[i])), pad = (hi - lo) * 0.12 || 1;
    P.range(Math.min(...ts) - 1.5, Math.max(...ts) + 1.5, lo - pad, hi + pad)
      .axes({ xlabel: '観測日（UT）', ylabel, xfmt: (x) => App.mdOf(x), yfmt, zero: false });
    const s = d[sel];
    if (s) P.vline(s.t, App.col('gold'), 1.5, []);
    P.pts(ts, ys, App.col('sin'), 4, errs);
    if (s) P.pts([s.t], [ys[sel]], App.col('gold'), 7);
  }

  function draw() {
    const d = days();
    sel = Math.min(sel, Math.max(0, d.length - 1));
    const fe = d.map((x) => (Number.isFinite(x.ve) ? (x.ve * K.F0) / K.C : 0));
    drawOne(PF, d.map((x) => x.mu), fe, '周波数 μ [MHz]', (y) => y.toFixed(3));
    drawOne(PV, d.map((x) => x.v), d.map((x) => (Number.isFinite(x.ve) ? x.ve : 0)), '視線速度 v [km/s]', (y) => +y.toFixed(2));
    document.getElementById('ch7').innerHTML = d.map((x, i) => `<button data-i="${i}" aria-pressed="${i === sel}">${App.mdOf(x.t)}</button>`).join('');
    const el = document.getElementById('calc7'), s = d[sel];
    if (!s) { el.innerHTML = '<p class="msg">ステップ6でデータを選んでください</p>'; return; }
    const df = (s.mu - K.F0) * 1000;
    el.innerHTML = `
      <div>${App.dtOf(s.t)} UT　ピーク周波数 <var>μ</var> = <b>${s.mu.toFixed(6)}</b> MHz</div>
      <div><var>f</var><sub>0</sub> − <var>μ</var> = 1420.405752 − ${s.mu.toFixed(6)} = ${App.sgn(-df / 1000, 6)} MHz（${App.sgn(-df, 1)} kHz）</div>
      <div><var>v</var> = 299 792.458 × (${App.sgn(-df / 1000, 6)}) ÷ 1420.405752 = <span class="big c-sin">${App.sgn(s.v, 2)}</span> km/s</div>
      <div class="note">${s.v > 0.05 ? '正 → 遠ざかっている' : s.v < -0.05 ? '負 → 近づいている' : 'ほぼ0'}（地球の公転の分と、水素ガス自身の動きの分の合計）</div>`;
  }

  App.steps.s7 = {
    init() {
      PF = new App.Plot(document.getElementById('cv7f'), { l: 88 });
      PV = new App.Plot(document.getElementById('cv7v'), { l: 88 });
      document.getElementById('ch7').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { sel = +b.dataset.i; draw(); } });
      App.watch(PF.c, draw); App.watch(PV.c, draw);
    },
    show() { draw(); }
  };
})();
