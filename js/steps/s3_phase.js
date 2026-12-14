/* ステップ3：初期位相 φ（スタート位置のちがい）と練習問題 */
(function () {
  const App = window.App;
  const T = 12, TMAX = 24;
  let cv, P, t = 0, phi = 60, anim, Q, qphi = 90, rand = App.rng(7);

  const y = (x, ph) => Math.sin(App.rad((360 * x) / T + ph));
  const t0Of = (ph) => ((((-ph / 360) * T) % T) + T) % T;

  function draw() {
    P.fit();
    const scale = (P.h - 14 - 42) / 2.8, leftW = 2.6 * scale;
    P.pad.l = leftW + 46;
    P.range(0, TMAX, -1.4, 1.4).axes({ xlabel: '時刻 t [秒]（周期 T = 12 秒）', ylabel: 'y', xstep: 3, ystep: 0.5 });
    const c = P.ctx, red = App.col('sin'), mute = App.col('mute'), ink = App.col('ink'), gold = App.col('gold');
    const cx = leftW / 2 + 4, cy = P.Y(0), R = scale;
    c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke();
    c.strokeStyle = mute; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - R * 1.15, cy); c.lineTo(cx + R * 1.15, cy); c.stroke();
    // スタート位置と φ の弧
    c.strokeStyle = gold; c.lineWidth = 3; c.beginPath();
    c.arc(cx, cy, R * 0.32, 0, -App.rad(phi), phi > 0); c.stroke();
    c.fillStyle = gold; c.font = '14px "BIZ UDPGothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('φ', cx + R * 0.47 * Math.cos(App.rad(phi / 2)), cy - R * 0.47 * Math.sin(App.rad(phi / 2)));
    const sp = App.rad(phi);
    c.strokeStyle = gold; c.lineWidth = 2; c.beginPath(); c.arc(cx + R * Math.cos(sp), cy - R * Math.sin(sp), 9, 0, 2 * Math.PI); c.stroke();
    // 2つの点
    const pt = (ph, col, r) => {
      const a = App.rad((360 * t) / T + ph), px = cx + R * Math.cos(a), py = cy - R * Math.sin(a);
      c.fillStyle = col; c.beginPath(); c.arc(px, py, r, 0, 2 * Math.PI); c.fill();
      return [px, py];
    };
    pt(0, mute, 6);
    const [px, py] = pt(phi, red, 7);
    c.strokeStyle = red; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(px, py); c.lineTo(P.X(t), P.Y(y(t, phi))); c.stroke(); c.setLineDash([]);
    // グラフ
    P.fn((x) => y(x, 0), mute, 2, [6, 5]);
    P.fn((x) => y(x, phi), red, 3);
    P.vline(0, gold, 2, [], 't = 0');
    const t0 = t0Of(phi);
    for (let k = 0; t0 + k * T <= TMAX; k++) {
      P.pts([t0 + k * T], [0], App.col('cos'), 6);
    }
    P.label('t₀', t0, 0.12, App.col('cos'), 'center');
    P.pts([t, t], [y(t, 0), y(t, phi)], red, 0.01);
    P.pts([t], [y(t, phi)], red, 6);
    P.pts([t], [y(t, 0)], mute, 5);
    const sign = phi >= 0 ? '+' : '−';
    document.getElementById('f3').textContent = `y = sin(360° × t / 12 ${sign} ${Math.abs(phi)}°)`;
    document.getElementById('r3t0').textContent = `${t0.toFixed(2)} 秒`;
  }

  function drawQ() {
    Q.fit().range(0, TMAX, -1.4, 1.4).axes({ xlabel: '時刻 t [秒]', ylabel: 'y', xstep: 1, ystep: 0.5, xfmt: (x) => (x % 3 === 0 ? x : '') });
    Q.fn((x) => y(x, qphi), App.col('sin'), 3);
  }
  function newQ() {
    let v; do { v = Math.round(rand.u() * 24) * 15 - 165; } while (v === qphi);
    qphi = v; document.getElementById('q3msg').textContent = ''; drawQ();
  }
  function check() {
    const ans = +document.getElementById('q3in').value, d = Math.abs(App.wrap180(ans - qphi)), t0 = t0Of(qphi);
    const m = document.getElementById('q3msg');
    m.innerHTML = d < 7.5
      ? `<b class="c-ok">正解！</b> φ = ${qphi}°（t₀ = ${t0.toFixed(1)} 秒、φ = −360° × ${t0.toFixed(1)} / 12 = ${(-30 * t0).toFixed(0)}°${Math.abs(-30 * t0 - qphi) > 1 ? ` ＝ ${qphi}°` : ''}）`
      : `<b class="c-sin">もう一度</b> 上向きに0を横切る最初の時刻 t₀ を読み取り、φ = −360° × t₀ / 12 を計算しよう（あなたの答えとの差 ${d.toFixed(0)}°）`;
  }

  App.steps.s3 = {
    init() {
      cv = document.getElementById('cv3'); P = new App.Plot(cv);
      Q = new App.Plot(document.getElementById('cv3q'));
      App.bindRange('s3P', (v) => (v > 0 ? '+' : '') + v + '°', (v) => { phi = v; P.w && draw(); });
      anim = App.loop('s3', (dt) => { t += dt; if (t > TMAX) t = 0; draw(); });
      const pb = document.getElementById('p3');
      pb.addEventListener('click', () => { anim.on ? anim.stop() : anim.start(); pb.textContent = anim.on ? '一時停止' : '再生'; });
      document.getElementById('r3').addEventListener('click', () => { anim.stop(); pb.textContent = '再生'; t = 0; draw(); });
      document.getElementById('q3ok').addEventListener('click', check);
      document.getElementById('q3new').addEventListener('click', newQ);
      document.getElementById('q3in').addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      App.watch(cv, draw); App.watch(Q.c, drawQ);
    },
    show() { draw(); drawQ(); }
  };
})();
