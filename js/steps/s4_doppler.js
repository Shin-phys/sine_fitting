/* ステップ4：ドップラー効果で水素線の山がずれる */
(function () {
  const App = window.App, K = App.K;
  let P, v = 10, bins = false;
  const SIG = 0.058, CH = 0.009375;

  function draw() {
    const f = K.F0 * (1 - v / K.C), g = (x, mu) => Math.exp(-((x - mu) ** 2) / (2 * SIG * SIG));
    P.fit().range(K.F0 - 0.36, K.F0 + 0.36, -0.08, 1.25).axes({ xlabel: '周波数 [MHz]', ylabel: '電波の強さ（相対）', xstep: 0.1, ystep: 0.25, xfmt: (x) => x.toFixed(1) });
    const red = App.col('sin'), mute = App.col('mute');
    if (bins) {
      // 受信機のチャンネル（9.375 kHz ごと）で測った値
      const xs = [], ys = [];
      for (let x = K.F0 - 0.36; x <= K.F0 + 0.36; x += CH) { xs.push(x); ys.push(g(x, f)); }
      const c = P.ctx; c.fillStyle = App.col('shade');
      P.clip(() => xs.forEach((x, i) => { const a = P.X(x - CH / 2), b = P.X(x + CH / 2); c.fillRect(a, P.Y(ys[i]), b - a - 1, P.Y(0) - P.Y(ys[i])); }));
      P.pts(xs, ys, red, 2.5);
    }
    P.fn((x) => g(x, K.F0), mute, 2, [6, 5], 600);
    P.fn((x) => g(x, f), red, 3, null, 600);
    P.vline(K.F0, mute, 1.5, [4, 4], 'f₀（静止）');
    P.vline(f, red, 1.5, [], '');
    // ずれの矢印
    const c = P.ctx, y = P.Y(1.12);
    if (Math.abs(v) > 0.4) App.arrow(c, P.X(K.F0), y, P.X(f), y, red, 2.5, 9);
    P.label(`${v > 0 ? '遠ざかる → 低い周波数へ' : v < 0 ? '近づく → 高い周波数へ' : 'ずれなし'}`, f, 1.17, red, v >= 0 ? 'right' : 'left');
    document.getElementById('r5f').textContent = f.toFixed(6);
    document.getElementById('r5d').textContent = App.sgn((f - K.F0) * 1000, 1);
  }

  App.steps.s4 = {
    init() {
      P = new App.Plot(document.getElementById('cv5'));
      App.bindRange('s5v', (x) => (x > 0 ? '+' : '') + x.toFixed(1) + ' km/s', (x) => { v = x; P.w && draw(); });
      const b = document.getElementById('b5bin');
      b.addEventListener('click', () => { bins = !bins; b.classList.toggle('on', bins); b.textContent = bins ? 'チャンネル幅を隠す' : '受信機のチャンネル幅を表示'; draw(); });
      App.watch(P.c, draw);
    },
    show() { draw(); }
  };
})();
