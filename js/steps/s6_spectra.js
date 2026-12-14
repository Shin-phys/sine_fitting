/* ステップ6：実データのスペクトルにガウス関数を当てはめ、ピーク周波数を決める */
(function () {
  const App = window.App, K = App.K;
  let P, PT, sel = 0, mode = 'one', half = 0.3;

  /* ファイル名から観測日時（UT）を読む */
  function parseName(name) {
    const m = name.match(/UT(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
    return m ? App.tOf(+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]) : null;
  }
  function parseCSV(text) {
    const f = [], y = [];
    for (const line of text.split(/\r?\n/)) {
      const p = line.split(/[,\t;]/);
      if (p.length < 2) continue;
      const a = parseFloat(p[0]), b = parseFloat(p[1]);
      if (Number.isFinite(a) && Number.isFinite(b)) { f.push(a); y.push(b); }
    }
    return { f, y };
  }

  function setDatasets(list) {
    App.state.datasets = list.slice().sort((a, b) => a.t - b.t);
    sel = Math.min(sel, App.state.datasets.length - 1);
    compute();
  }

  /* 全部の日について当てはめ直す */
  function compute() {
    App.state.source = 'spectra';
    const old = new Map(App.state.days.map((d) => [d.name, d.use]));
    App.state.days = App.state.datasets.map((ds) => {
      const g = App.fit.gaussFit(ds.f, ds.y, half);
      return {
        name: ds.name, t: ds.t, mu: g.mu, sigma: g.sigma, a: g.a, g,
        v: (K.C * (K.F0 - g.mu)) / K.F0, ve: (K.C * g.muErr) / K.F0,
        use: old.has(ds.name) ? old.get(ds.name) : g.ok && g.a > 0
      };
    });
    renderChips(); renderTable(); draw();
    App.dataChanged && App.dataChanged();
  }

  function renderChips() {
    const el = document.getElementById('ch6');
    if (App.state.source === 'direct') { el.innerHTML = ''; return; }
    el.innerHTML = App.state.days.map((d, i) => `<button data-i="${i}" aria-pressed="${i === sel && mode === 'one'}">${App.mdOf(d.t)}</button>`).join('');
  }
  function renderTable() {
    const tb = document.querySelector('#tb6 tbody');
    tb.innerHTML = App.state.days.map((d, i) => `<tr data-i="${i}" class="${i === sel ? 'sel' : ''}"><td>${App.dtOf(d.t)}</td><td>${d.t.toFixed(3)}</td><td>${d.mu.toFixed(6)}</td><td>${App.fmt(d.sigma * 1000, 1)}</td><td>${d.v.toFixed(2)}</td><td>${App.fmt(d.ve, 2)}</td><td><input type="checkbox" data-u="${i}" ${d.use ? 'checked' : ''} aria-label="この日を使う"></td></tr>`).join('');
  }

  function draw() { drawS(); if (PT) drawT(); }
  function drawS() {
    const days = App.state.days, sets = App.state.datasets;
    if (!days.length) { P.fit(); return; }
    if (App.state.source === 'direct') {
      P.fit(); const c = P.ctx; c.fillStyle = App.col('mute'); c.font = '15px "BIZ UDPGothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('いまはピーク周波数の一覧（直接入力）を使っています', P.w / 2, P.h / 2 - 12);
      c.fillText('スペクトルを見るには「スペクトル（CSV）から求めた値に戻す」', P.w / 2, P.h / 2 + 14);
      document.getElementById('r6').innerHTML = `<span>直接入力：${days.length} 日分（${App.mdOf(days[0].t)}〜${App.mdOf(days[days.length - 1].t)}）</span>`;
      return;
    }
    let fmin = Infinity, fmax = -Infinity;
    sets.forEach((s) => { fmin = Math.min(fmin, s.f[0], s.f[s.f.length - 1]); fmax = Math.max(fmax, s.f[0], s.f[s.f.length - 1]); });
    P.fit().range(fmin, fmax, -0.03, 0.19).axes({ xlabel: '周波数 [MHz]', ylabel: '強さ', xstep: 0.2, ystep: 0.05, xfmt: (x) => x.toFixed(1) });
    const red = App.col('sin'), mute = App.col('mute'), ink = App.col('ink'), blue = App.col('cos');
    P.vline(K.F0, mute, 1.2, [4, 4], 'f₀');
    const r6 = document.getElementById('r6');
    if (mode === 'all') {
      const n = days.length;
      days.forEach((d, i) => {
        const ds = sets[i], k = n > 1 ? i / (n - 1) : 0;
        const col = `hsl(${210 - 210 * k} 70% ${App.isDark() ? 62 : 42}%)`;
        P.line(ds.f, ds.y, col, 1.4);
        P.vline(d.mu, col, 1, [2, 3]);
      });
      P.label(`青：${App.mdOf(days[0].t)} → 赤：${App.mdOf(days[n - 1].t)}`, fmax - 0.02, 0.175, ink, 'right', 'middle');
      r6.innerHTML = `<span>山の中心が、日を追うごとに低い周波数（左）へ動いています。${App.mdOf(days[0].t)}〜${App.mdOf(days[n - 1].t)} で <b>${((days[n - 1].mu - days[0].mu) * 1000).toFixed(1)} kHz</b></span>`;
      return;
    }
    const d = days[sel], ds = sets[sel], g = d.g;
    P.band(g.fc - half, g.fc + half, App.col('shade'));
    const inW = ds.f.map((x) => Math.abs(x - g.fc) <= half);
    P.pts(ds.f.filter((_, i) => !inW[i]), ds.y.filter((_, i) => !inW[i]), mute, 2.5);
    P.pts(ds.f.filter((_, i) => inW[i]), ds.y.filter((_, i) => inW[i]), ink, 3);
    P.fn((x) => g.b0 + g.b1 * (x - 1420.4), blue, 1.2, [5, 4], 100, g.fc - half, g.fc + half);
    P.fn((x) => App.fit.gauss(x, g.p), red, 3, null, 400, g.fc - half, g.fc + half);
    P.vline(d.mu, red, 2, [], 'μ');
    r6.innerHTML = `<span>${App.dtOf(d.t)} UT</span><span>中心 <var>μ</var> = <b class="c-sin">${d.mu.toFixed(6)}</b> MHz</span><span><var>σ</var> = ${(d.sigma * 1000).toFixed(1)} kHz</span><span><var>a</var> = ${d.a.toFixed(3)}</span><span>視線速度 <var>v</var> = <b class="c-sin">${d.v.toFixed(2)} ± ${d.ve.toFixed(2)}</b> km/s</span>`;
  }

  /* ピーク周波数を日付順に並べたグラフ */
  function drawT() {
    const days = App.state.days;
    PT.fit();
    if (!days.length) return;
    const ts = days.map((d) => d.t), ms = days.map((d) => d.mu), me = days.map((d) => (Number.isFinite(d.ve) ? (d.ve * K.F0) / K.C : 0));
    const lo = Math.min(...ms.map((m, i) => m - me[i])), hi = Math.max(...ms.map((m, i) => m + me[i])), pad = (hi - lo) * 0.12 + 0.002;
    PT.range(Math.min(...ts) - 1.5, Math.max(...ts) + 1.5, lo - pad, hi + pad)
      .axes({ xlabel: '観測日（UT）', ylabel: 'ピーク周波数 μ [MHz]', xfmt: (x) => App.mdOf(x), yfmt: (y) => y.toFixed(3), zero: false });
    const u = days.filter((d) => d.use), n = days.filter((d) => !d.use);
    PT.pts(n.map((d) => d.t), n.map((d) => d.mu), App.col('mute'), 3.5);
    PT.pts(u.map((d) => d.t), u.map((d) => d.mu), App.col('sin'), 4, u.map((d) => (Number.isFinite(d.ve) ? (d.ve * K.F0) / K.C : 0)));
  }

  function select(i) { if (App.state.source === 'direct') return; sel = i; mode = 'one'; setSeg(); renderChips(); renderTable(); draw(); }
  function setSeg() { document.querySelectorAll('#m6 button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === mode)); }

  function tsv() {
    const head = ['観測日時(UT)', 't[日]', '中心周波数μ[MHz]', '幅σ[kHz]', '高さa', '視線速度v[km/s]', '±[km/s]', '使う'];
    return [head.join('\t')].concat(App.state.days.map((d) => [App.dtOf(d.t), d.t.toFixed(4), d.mu.toFixed(6), App.fmt(d.sigma * 1000, 2), App.fmt(d.a, 4), d.v.toFixed(3), App.fmt(d.ve, 3), d.use ? 1 : 0].join('\t'))).join('\n');
  }
  async function copy() {
    const text = tsv(), msg = document.getElementById('msg6');
    try { await navigator.clipboard.writeText(text); msg.textContent = 'コピーしました。Excelのセルに貼り付けてください。'; msg.style.color = App.col('ok'); }
    catch (e) {
      msg.style.color = ''; msg.textContent = '自動コピーができない環境です。下の枠の中を全部選んでコピーしてください。';
      let ta = document.getElementById('ta6');
      if (!ta) { ta = document.createElement('textarea'); ta.id = 'ta6'; ta.rows = 6; ta.style.width = '100%'; msg.after(ta); }
      ta.value = text; ta.focus(); ta.select();
    }
  }

  async function addFiles(files) {
    const msg = document.getElementById('msg6'); msg.style.color = '';
    const list = App.state.datasets.slice(), bad = [];
    for (const file of files) {
      const t = parseName(file.name), { f, y } = parseCSV(await file.text());
      if (t == null || f.length < 20) { bad.push(file.name); continue; }
      const i = list.findIndex((d) => d.name === file.name);
      const ds = { name: file.name, t, f, y };
      i >= 0 ? (list[i] = ds) : list.push(ds);
    }
    setDatasets(list);
    msg.textContent = bad.length ? `読めなかったファイル：${bad.join('、')}（ファイル名に UT年月日T時分秒 が必要です）` : `${files.length} 件を追加しました（合計 ${list.length} 日）。`;
    if (!bad.length) msg.style.color = App.col('ok');
  }

  /* ピーク周波数の一覧を読む：日時（UT）と 14xx.xxx の数を順番に組にする */
  function parseDirect(text) {
    const dates = [...text.matchAll(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/g)]
      .map((m) => App.tOf(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0)));
    const freqs = [...text.replace(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})[T ][\d:]+/g, ' ').matchAll(/(?<![\d.])1[34]\d\d\.\d+/g)].map((m) => parseFloat(m[0]));
    return { dates, freqs };
  }
  function applyDirect() {
    const msg = document.getElementById('msg6b'); msg.style.color = '';
    const { dates, freqs } = parseDirect(document.getElementById('ta6in').value);
    if (!dates.length || dates.length !== freqs.length) {
      msg.textContent = `日時 ${dates.length} 個、周波数 ${freqs.length} 個が見つかりました。同じ数になるように直してください。`;
      return;
    }
    App.state.source = 'direct';
    App.state.days = dates.map((t, i) => ({
      name: App.dtOf(t), t, mu: freqs[i], sigma: NaN, a: NaN, g: null,
      v: (K.C * (K.F0 - freqs[i])) / K.F0, ve: NaN, use: true
    })).sort((a, b) => a.t - b.t);
    renderChips(); renderTable(); draw();
    App.dataChanged && App.dataChanged();
    msg.textContent = `${dates.length} 日分を読み込みました。ステップ7〜9はこの値で計算されます。`; msg.style.color = App.col('ok');
  }

  function loadSample() {
    setDatasets(window.SAMPLE_DATA.map((d) => ({ name: d.name, t: parseName(d.name), f: d.f, y: d.y })));
  }

  App.steps.s6 = {
    init() {
      P = new App.Plot(document.getElementById('cv6'), { l: 56 });
      App.bindRange('s6w', (v) => '±' + v.toFixed(2) + ' MHz', (v) => { half = v; if (App.state.datasets.length) compute(); });
      document.getElementById('ch6').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) select(+b.dataset.i); });
      document.querySelector('#tb6 tbody').addEventListener('click', (e) => {
        const u = e.target.closest('[data-u]');
        if (u) { App.state.days[+u.dataset.u].use = u.checked; drawT(); App.dataChanged && App.dataChanged(); return; }
        const tr = e.target.closest('tr'); if (tr) select(+tr.dataset.i);
      });
      document.getElementById('m6').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; setSeg(); renderChips(); draw(); });
      document.getElementById('cp6').addEventListener('click', copy);
      document.getElementById('f6').addEventListener('change', (e) => { if (e.target.files.length) addFiles([...e.target.files]); e.target.value = ''; });
      document.getElementById('rs6').addEventListener('click', () => { App.state.days = []; loadSample(); const m = document.getElementById('msg6'); m.textContent = 'サンプルデータ（16日分）に戻しました。'; m.style.color = App.col('ok'); });
      document.getElementById('ap6').addEventListener('click', applyDirect);
      document.getElementById('bk6').addEventListener('click', () => { App.state.days = []; compute(); const m = document.getElementById('msg6b'); m.textContent = 'スペクトル（CSV）から求めた値に戻しました。'; m.style.color = App.col('ok'); });
      PT = new App.Plot(document.getElementById('cv6t'), { l: 88 });
      App.watch(P.c, drawS); App.watch(PT.c, drawT);
      loadSample();
    },
    show() { draw(); }
  };
})();
