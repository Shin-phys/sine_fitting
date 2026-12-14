/* ステップ9：振幅 A → 公転速度 → 1天文単位 */
(function () {
  const App = window.App, K = App.K;
  let iA, iE;

  function useFit() {
    const fx = App.state.fixed;
    if (!fx) return;
    iA.value = fx.A.toFixed(2); iE.value = fx.sA.toFixed(2); calc();
  }

  function calc() {
    const A = parseFloat(iA.value), E = Math.abs(parseFloat(iE.value)) || 0;
    const el = document.getElementById('calc8'), bars = document.getElementById('bars8');
    if (!Number.isFinite(A) || A <= 0) { el.innerHTML = '<p class="msg">振幅 A を入れてください</p>'; bars.innerHTML = ''; return; }
    const cb = Math.cos(App.rad(K.BETA_S)), vE = A / cb, sv = E / cb;
    const Ts = K.T * 86400, r = (vE * Ts) / (2 * Math.PI), sr = (sv * Ts) / (2 * Math.PI);
    const ratio = r / K.AU, fx = App.state.fixed;
    el.innerHTML = `
      <div><var>v</var><sub>E</sub> = ${A.toFixed(2)} ÷ cos ${K.BETA_S}° = <b class="c-cos">${vE.toFixed(2)} ± ${sv.toFixed(2)} km/s</b></div>
      <div><var>T</var> = 365.25 日 × 86 400 秒 = 3.156 × 10<sup>7</sup> 秒</div>
      <div>2π<var>r</var> = <var>v</var><sub>E</sub><var>T</var> = ${((vE * Ts) / 1e8).toFixed(3)} × 10<sup>8</sup> km</div>
      <div style="margin-top:6px"><var>r</var> = <span class="big c-sin">${(r / 1e8).toFixed(3)} ± ${(sr / 1e8).toFixed(3)}</span> × 10<sup>8</sup> km</div>
      <div class="note">真の値 1.496 × 10<sup>8</sup> km との差：${App.sgn((ratio - 1) * 100, 1)} %${fx ? `　（使った φ = ${fx.phi.toFixed(1)}°、データ ${fx.x.length} 日分）` : ''}</div>`;
    // 比較バー（0〜2億km）
    const pct = (x) => Math.max(0, Math.min(100, ((x - 1e8) / 1e8) * 100));
    bars.innerHTML = `
      <div class="bar"><i style="width:${pct(K.AU)}%;background:var(--mute);opacity:.45"></i><span>真の値 1.496 億 km</span></div>
      <div class="bar"><i style="width:${pct(r)}%;background:var(--sin)"></i>
        <b style="position:absolute;top:3px;bottom:3px;left:${pct(r - sr)}%;width:${Math.max(0.4, pct(r + sr) - pct(r - sr))}%;border-left:2px solid var(--ink);border-right:2px solid var(--ink)"></b>
        <span style="color:#fff">この観測 ${(r / 1e8).toFixed(3)} 億 km（±${(sr / 1e8).toFixed(3)}）</span></div>
      <p class="note" style="margin:2px 0">黒い縦線ではさまれた部分が ± の範囲。</p>`;
  }

  App.steps.s9 = {
    init() {
      iA = document.getElementById('i8A'); iE = document.getElementById('i8E');
      iA.addEventListener('input', calc); iE.addEventListener('input', calc);
      document.getElementById('u8').addEventListener('click', useFit);
      useFit();
    },
    dataChanged: useFit,
    show() { if (!iA.value) useFit(); else calc(); }
  };
})();
