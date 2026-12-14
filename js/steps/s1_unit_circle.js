/* ステップ1：単位円と sinθ・cosθ */
(function () {
  const App = window.App;
  let th = 30, cv, ctx, anim, geo;

  function draw() {
    const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = r.width, h = r.height, R = Math.min(w, h) * 0.36, ox = w / 2, oy = h / 2;
    geo = { ox, oy, R };
    const ink = App.col('ink'), mute = App.col('mute'), grid = App.col('grid'), red = App.col('sin'), blue = App.col('cos');
    ctx.clearRect(0, 0, w, h);
    ctx.font = '14px "BIZ UDPGothic", sans-serif';
    // 方眼
    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    for (let k = -1.2; k <= 1.21; k += 0.2) {
      ctx.beginPath(); ctx.moveTo(ox + k * R, oy - 1.25 * R); ctx.lineTo(ox + k * R, oy + 1.25 * R); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox - 1.25 * R, oy + k * R); ctx.lineTo(ox + 1.25 * R, oy + k * R); ctx.stroke();
    }
    // 軸
    App.arrow(ctx, ox - 1.3 * R, oy, ox + 1.32 * R, oy, mute, 1.5, 8);
    App.arrow(ctx, ox, oy + 1.3 * R, ox, oy - 1.32 * R, mute, 1.5, 8);
    ctx.fillStyle = mute; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('1', ox + R + 8, oy + 4); ctx.fillText('−1', ox - R - 10, oy + 4);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('1', ox - 6, oy - R - 8); ctx.fillText('−1', ox - 6, oy + R + 10);
    ctx.textAlign = 'left'; ctx.fillText('x', ox + 1.33 * R + 4, oy); ctx.textBaseline = 'bottom'; ctx.fillText('y', ox + 6, oy - 1.3 * R);
    ctx.textBaseline = 'top'; ctx.textAlign = 'right'; ctx.fillText('O', ox - 4, oy + 4);
    // 円
    ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ox, oy, R, 0, 2 * Math.PI); ctx.stroke();
    const a = App.rad(th), px = ox + R * Math.cos(a), py = oy - R * Math.sin(a);
    // 角度の弧
    ctx.strokeStyle = App.col('gold'); ctx.lineWidth = 2.5; ctx.beginPath();
    const am = ((th % 360) + 360) % 360;
    ctx.arc(ox, oy, R * 0.22, 0, -App.rad(am), true); ctx.stroke();
    ctx.fillStyle = App.col('gold'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const mid = -App.rad(am / 2);
    ctx.fillText('θ', ox + R * 0.3 * Math.cos(mid), oy + R * 0.3 * Math.sin(mid));
    // 半径
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(px, py); ctx.stroke();
    // cos（横）
    ctx.strokeStyle = blue; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(px, oy); ctx.stroke();
    // sin（高さ）
    ctx.strokeStyle = red; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(px, oy); ctx.lineTo(px, py); ctx.stroke();
    // y軸への投影
    ctx.setLineDash([4, 4]); ctx.strokeStyle = red; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ox, py); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = red; ctx.fillRect(ox - 4, py - 4, 8, 8);
    // ラベル
    ctx.font = '15px "BIZ UDPGothic", sans-serif';
    ctx.fillStyle = red; ctx.textAlign = Math.cos(a) >= 0 ? 'left' : 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('sinθ', px + (Math.cos(a) >= 0 ? 8 : -8), (py + oy) / 2);
    ctx.fillStyle = blue; ctx.textAlign = 'center'; ctx.textBaseline = Math.sin(a) >= 0 ? 'top' : 'bottom';
    ctx.fillText('cosθ', (ox + px) / 2, oy + (Math.sin(a) >= 0 ? 8 : -8));
    ctx.fillStyle = ink; ctx.font = 'bold 15px "BIZ UDPGothic", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('P', px + 10 * Math.cos(a) + 4, py - 10 * Math.sin(a) - 2);
    // 点P
    ctx.fillStyle = red; ctx.beginPath(); ctx.arc(px, py, 9, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = App.col('bg'); ctx.lineWidth = 2; ctx.stroke();

    const s = Math.sin(a), c = Math.cos(a), z = (x) => (Math.abs(x) < 5e-4 ? 0 : x);
    document.getElementById('r1th').textContent = `${Math.round(am)}°`;
    document.getElementById('r1s').textContent = z(s).toFixed(3);
    document.getElementById('r1c').textContent = z(c).toFixed(3);
  }

  function set(v) { th = v; draw(); }

  App.steps.s1 = {
    init() {
      cv = document.getElementById('cv1'); ctx = cv.getContext('2d');
      App.watch(cv, draw);
      const fromEv = (e) => {
        const r = cv.getBoundingClientRect();
        const x = e.clientX - r.left - geo.ox, y = -(e.clientY - r.top - geo.oy);
        let d = App.deg(Math.atan2(y, x)); if (d < 0) d += 360; set(d);
      };
      let drag = false;
      cv.addEventListener('pointerdown', (e) => { drag = true; anim.stop(); cv.setPointerCapture(e.pointerId); fromEv(e); });
      cv.addEventListener('pointermove', (e) => { if (drag) fromEv(e); });
      cv.addEventListener('pointerup', () => (drag = false));
      document.querySelectorAll('#b1 [data-a]').forEach((b) => b.addEventListener('click', () => { anim.stop(); set(+b.dataset.a); }));
      let goal = 0;
      anim = App.loop('s1', (dt) => {
        th += 60 * dt;
        if (th >= goal) { th = goal % 360; anim.stop(); }
        draw();
      });
      document.getElementById('p1').addEventListener('click', () => { goal = Math.floor(th) + 360; anim.start(); });
    },
    show() { draw(); }
  };
})();
