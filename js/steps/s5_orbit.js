/* ステップ5：季節によって周波数が変わる（地球の速度と視線のなす角） */
(function () {
  const App = window.App, K = App.K;
  let ca, cb, ctx, G, t = 330, anim, slider;
  const vlos = (tt) => -K.VE * Math.cos(App.rad(K.BETA_S)) * Math.sin(App.rad(App.lamSun(tt) - K.LAM_S));

  function drawOrbit() {
    const r = ca.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    ca.width = Math.round(r.width * dpr); ca.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = r.width, h = r.height, ox = w / 2, oy = h * 0.56, R = Math.min(w, h) * 0.3;
    const ink = App.col('ink'), mute = App.col('mute'), red = App.col('sin'), blue = App.col('cos'), gold = App.col('gold'), grid = App.col('grid');
    ctx.clearRect(0, 0, w, h);
    ctx.font = '13px "BIZ UDPGothic", sans-serif';
    // 春分点の方向
    App.arrow(ctx, ox + R * 1.18, oy, w - 10, oy, mute, 1.2, 7);
    ctx.fillStyle = mute; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('黄経0°の方向', w - 10, oy - 4);
    // 軌道
    ctx.strokeStyle = grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ox - R * 1.1, oy); ctx.lineTo(ox + R * 1.1, oy); ctx.moveTo(ox, oy - R * 1.1); ctx.lineTo(ox, oy + R * 1.1); ctx.stroke();
    ctx.strokeStyle = mute; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ox, oy, R, 0, 2 * Math.PI); ctx.stroke();
    // 季節の地球の位置（ラベルは軌道の外側）
    [['春分', 180], ['夏至', 270], ['秋分', 0], ['冬至', 90]].forEach(([n, L]) => {
      const a = App.rad(L), x = ox + R * Math.cos(a), y = oy - R * Math.sin(a);
      ctx.fillStyle = mute; ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lx = ox + (R + 22) * Math.cos(a) + (L === 90 ? -26 : 0), ly = oy - (R + 16) * Math.sin(a) + (L === 0 || L === 180 ? 14 : 0);
      ctx.fillText(n, lx, ly);
    });
    // 太陽
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(ox, oy, 13, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('太陽', ox, oy + 16);
    // 地球
    const LE = App.lamSun(t) + 180, ex = ox + R * Math.cos(App.rad(LE)), ey = oy - R * Math.sin(App.rad(LE));
    // 観測方向（λs = 89.8°、画面のほぼ真上）
    const ns = App.rad(K.LAM_S), nx = Math.cos(ns), ny = -Math.sin(ns);
    ctx.strokeStyle = mute; ctx.lineWidth = 1.2; ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.moveTo(ex - nx * R * 0.7, ey - ny * R * 0.7); ctx.lineTo(ex + nx * h, ey + ny * h); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = mute; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('↑ 観測方向 (l, b) = (186°, 0°) の水素ガス（はるか遠く）', 8, 8);
    // 速度ベクトル
    const va = App.rad(LE + 90), L = R * 0.55, vx = Math.cos(va), vy = -Math.sin(va);
    const tipx = ex + vx * L, tipy = ey + vy * L;
    App.arrow(ctx, ex, ey, tipx, tipy, blue, 3, 11);
    ctx.fillStyle = blue; ctx.textAlign = vx >= 0 ? 'left' : 'right'; ctx.textBaseline = vy >= 0 ? 'top' : 'bottom';
    ctx.fillText('地球の速度', tipx + vx * 8, tipy + vy * 8);
    // 視線方向への投影
    const proj = vx * nx + vy * ny; // 近づく向きが正
    const qx = ex + nx * proj * L, qy = ey + ny * proj * L;
    ctx.strokeStyle = red; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(qx, qy); ctx.stroke(); ctx.setLineDash([]);
    if (Math.abs(proj) > 0.02) App.arrow(ctx, ex, ey, qx, qy, red, 5, 12);
    ctx.fillStyle = red; ctx.font = 'bold 13px "BIZ UDPGothic", sans-serif';
    const side = vx < 0 ? 1 : -1; // 速度の矢印と反対側に書く
    ctx.textAlign = side > 0 ? 'left' : 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(Math.abs(proj) < 0.02 ? '視線方向の成分 0' : proj > 0 ? '近づく成分' : '遠ざかる成分', ex + side * 12, Math.abs(proj) < 0.02 ? ey - 18 : (ey + qy) / 2);
    ctx.fillStyle = blue; ctx.beginPath(); ctx.arc(ex, ey, 9, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = ink; ctx.font = '13px "BIZ UDPGothic", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('地球', ex, ey + 12);
  }

  /* 水素ガス自身の速度（1年中変わらない分）：当てはめ結果があればそれを使う */
  const gasV = () => (App.state.fixed ? App.state.fixed.C : 12.4);
  const freqAt = (tt) => K.F0 * (1 - (gasV() + vlos(tt)) / K.C);

  function drawGraph() {
    const fc = K.F0 * (1 - gasV() / K.C), df = (K.F0 * 36) / K.C;
    G.fit().range(0, 365.25, fc - df, fc + df);
    G.axes({ xstep: 365.25 / 12, xfmt: (x) => (x > 360 ? '' : `${Math.round(x / 30.44) + 1}月`), ystep: 0.05, yfmt: (y) => y.toFixed(2), ylabel: '受ける周波数 [MHz]', xlabel: '日付（2026年）', zero: false });
    const days = App.state.days.filter((d) => d.use);
    if (days.length) {
      const a = Math.min(...days.map((d) => d.t)), b = Math.max(...days.map((d) => d.t));
      G.band(a - 0.5, Math.min(365.25, b + 0.5), App.col('shade'));
    }
    G.fn(() => K.F0, App.col('mute'), 1, [3, 4]);
    G.fn(freqAt, App.col('cos'), 2.5, null, 500);
    // 実際に測ったピーク周波数
    if (days.length) {
      G.pts(days.map((d) => d.t), days.map((d) => d.mu), App.col('sin'), 2.8);
      G.label('● 観測したピーク周波数', 345, fc - df * 0.75, App.col('sin'), 'right', 'middle');
    }
    G.vline(t, App.col('gold'), 2, []);
    G.pts([t], [freqAt(t)], App.col('gold'), 6);
  }

  function update() {
    drawOrbit(); drawGraph();
    // なす角 α：地球の速度の向き（λ☉ + 270°）と観測方向（λs）の角度
    const a = Math.abs(App.wrap180(App.lamSun(t) + 270 - K.LAM_S)), comp = -vlos(t);
    document.getElementById('r4a').textContent = a.toFixed(0) + '°';
    document.getElementById('r4v').textContent = `${App.sgn(comp, 1)} km/s（${Math.abs(comp) < 0.5 ? 'ほぼ0' : comp > 0 ? '近づく' : '遠ざかる'}）`;
    document.getElementById('r4f').textContent = freqAt(t).toFixed(4);
  }

  App.steps.s5 = {
    init() {
      ca = document.getElementById('cv4a'); ctx = ca.getContext('2d');
      cb = document.getElementById('cv4b'); G = new App.Plot(cb, { l: 84, b: 38 });
      slider = App.bindRange('s4t', (v) => App.mdOf(v), (v) => { t = v; G.w && update(); });
      anim = App.loop('s5', (dt) => { t = (t + 30 * dt) % 365; slider.el.value = t; document.querySelector('output[for=s4t]').textContent = App.mdOf(t); update(); });
      const pb = document.getElementById('p4');
      pb.addEventListener('click', () => { anim.on ? anim.stop() : anim.start(); pb.textContent = anim.on ? '一時停止' : '再生'; });
      document.querySelectorAll('#s4 [data-d]').forEach((b) => b.addEventListener('click', () => { anim.stop(); pb.textContent = '再生'; slider.set(+b.dataset.d); }));
      App.watch(ca, update); App.watch(cb, update);
    },
    show() { update(); }
  };
})();
