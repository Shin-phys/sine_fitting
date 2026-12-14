/* 起動とページ切りかえ（#s1〜#s9） */
(function () {
  const App = window.App;
  const ids = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'];

  /* データ（ステップ6）が変わったら、8・9の計算と表示を更新 */
  App.dataChanged = () => {
    App.steps.s8.recalc && App.steps.s8.recalc();
    App.steps.s9.dataChanged && App.steps.s9.dataChanged();
    if (App.current && App.current !== 's6') App.steps[App.current].show();
  };

  function route() {
    let id = (location.hash || '#s1').slice(1);
    if (!ids.includes(id)) id = 's1';
    App.current = id;
    ids.forEach((s) => { document.getElementById(s).hidden = s !== id; });
    document.querySelectorAll('#nav a').forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === '#' + id ? 'page' : 'false'));
    const link = document.querySelector(`#nav a[href="#${id}"]`);
    if (link) { const nav = document.getElementById('nav'); nav.scrollLeft = Math.max(0, link.offsetLeft - nav.offsetLeft - 16); }
    requestAnimationFrame(() => App.steps[id].show());
  }

  // s6 がデータを読み込むので、それを使う s7〜s9 を先に初期化しておく
  ['s1', 's2', 's3', 's4', 's5', 's7', 's8', 's9', 's6'].forEach((s) => {
    try { App.steps[s].init(); } catch (e) { console.error(s, e); }
  });
  App.dataChanged();
  App.onTheme.push(() => App.current && App.steps[App.current].show());
  window.addEventListener('hashchange', () => { route(); const m = document.querySelector('main').offsetTop; if (window.scrollY > m) window.scrollTo({ top: m - 8 }); });
  route();
})();
