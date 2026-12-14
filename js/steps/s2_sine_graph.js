/* ステップ2：回る点の高さ → sin のグラフ（振幅・周期・中心） */
(function () {
  const App = window.App;
  let cv, P, t = 0, A = 1, T = 6, C = 0, anim;
  const TMAX = 24;

  function draw() {
    P.fit();
    const h = P.h, scale = (h - 14 - 42) / 6.4, leftW = 4.6 * scale;
    P.pad.l = leftW + 46;
    P.range(0, TMAX, -3.2, 3.2).axes({ xlabel: '時刻 t [秒]', ylabel: 'y', ystep: 1 });
    const c = P.ctx, red = App.col('sin'), ink = App.col('ink'), mute = App.col('mute'), blue = App.col('cos');
    // 円
    const cx = leftW / 2 + 4, cy = P.Y(C), R = A * scale;
    c.strokeStyle = mute; c.lineWidth = 1; c.setLineDash([3, 4]);
    c.beginPath(); c.moveTo(cx - 2.3 * scale, P.Y(0)); c.lineTo(cx + 2.3 * scale, P.Y(0)); c.stroke(); c.setLineDash([]);
    c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke();
    c.fillStyle = blue; c.beginPath(); c.arc(cx, cy, 3.5, 0, 2 * Math.PI); c.fill();
    const a = App.rad((360 * t) / T), px = cx + R * Math.cos(a), py = cy - R * Math.sin(a);
    c.strokeStyle = ink; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, py); c.stroke();
    c.strokeStyle = red; c.lineWidth = 4; c.beginPath(); c.moveTo(px, cy); c.lineTo(px, py); c.stroke();
    // 点からグラフへの補助線
    const gx = P.X(t), gy = P.Y(A * Math.sin(a) + C);
    c.strokeStyle = red; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(px, py); c.lineTo(gx, gy); c.stroke(); c.setLineDash([]);
    // 中心Cの線・振幅の目盛り
    P.fn(() => C, blue, 1.2, [6, 5]);
    // 記録された曲線
    P.fn((x) => A * Math.sin(App.rad((360 * x) / T)) + C, red, 3, null, 600, 0, t);
    P.pts([t], [A * Math.sin(a) + C], red, 6);
    // 周期の目印
    c.fillStyle = mute; c.font = '12px "BIZ UDPGothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
    for (let k = 1; k * T <= TMAX; k++) { const x = P.X(k * T); c.fillRect(x - 1, P.B - 8, 2, 8); }
    c.fillStyle = App.col('gold'); c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText(`θ = ${Math.round(((360 * t) / T) % 360)}°`, 6, P.Tp + 2);
    document.getElementById('f2').textContent = `y = ${A.toFixed(1)} sin(360° × t / ${T.toFixed(1)}) ${C >= 0 ? '+' : '−'} ${Math.abs(C).toFixed(1)}`;
  }

  App.steps.s2 = {
    init() {
      cv = document.getElementById('cv2'); P = new App.Plot(cv);
      App.bindRange('s2A', (v) => v.toFixed(1), (v) => { A = v; P.w && draw(); });
      App.bindRange('s2T', (v) => v.toFixed(1) + ' 秒', (v) => { T = v; P.w && draw(); });
      App.bindRange('s2C', (v) => v.toFixed(1), (v) => { C = v; P.w && draw(); });
      anim = App.loop('s2', (dt) => { t += dt; if (t > TMAX) t = 0; draw(); });
      const pb = document.getElementById('p2');
      pb.addEventListener('click', () => { anim.on ? anim.stop() : anim.start(); pb.textContent = anim.on ? '一時停止' : '再生'; });
      document.getElementById('r2').addEventListener('click', () => { t = 0; draw(); });
      App.watch(cv, draw);
    },
    show() { draw(); anim.start(); document.getElementById('p2').textContent = '一時停止'; }
  };
})();
