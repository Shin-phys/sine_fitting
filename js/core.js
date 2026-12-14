/* 共通部品：定数・グラフ描画・日付・スライダー
   すべてのステップから App.xxx で使う */
(function () {
  const App = (window.App = window.App || {});
  App.steps = {};
  App.state = { days: [], datasets: [] };

  /* ---- 物理定数・観測条件 ---- */
  App.K = {
    F0: 1420.405751768,   // 水素21cm線の静止周波数 [MHz]
    C: 299792.458,        // 光速 [km/s]
    T: 365.25,            // 公転周期 [日]
    VE: 29.78,            // 地球の平均公転速度 [km/s]（シミュレーター用）
    AU: 1.495978707e8,    // 1天文単位 [km]
    LAM_S: 89.8,          // 観測方向 (l,b)=(186°,0°) の黄経 [°]
    BETA_S: 0.33,         // 同 黄緯 [°]
    T_SOLSTICE: 354.87,   // 2026年 冬至 12/21 20:50 UT（1/1 0時UT からの日数）
    T_EQUINOX: 78.61,     // 2026年 春分 3/20 14:46 UT
    EPOCH: Date.UTC(2026, 0, 1) // t = 0 の時刻
  };
  const K = App.K;

  /* 太陽黄経（冬至基準の等速近似）[°] */
  App.lamSun = (t) => 270 + (360 * (t - K.T_SOLSTICE)) / K.T;
  /* 視線速度が中央値を上向きに横切る日 t0、初期位相 φ */
  App.t0Geo = (base) => {
    // base: 'solstice' | 'equinox'
    // θ = λ☉ − λs + 180° = 0 となる日
    if (base === 'equinox') return K.T_EQUINOX + ((K.LAM_S - 180) / 360) * K.T + K.T;
    return K.T_SOLSTICE + ((K.LAM_S + 180 - 270) / 360) * K.T;
  };
  App.phiFromT0 = (t0) => wrap180((-360 * t0) / K.T);

  /* ---- 数学の小道具 ---- */
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  function wrap180(d) { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; }
  App.rad = rad; App.deg = deg; App.wrap180 = wrap180;
  App.fmt = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : '—');
  App.sgn = (x, n = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(n);

  /* ---- 日付 ---- */
  App.dateOf = (t) => new Date(K.EPOCH + t * 86400000);
  App.mdOf = (t) => { const d = App.dateOf(t); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
  App.dtOf = (t) => { const d = App.dateOf(t); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  App.tOf = (y, mo, d, h = 0, mi = 0, s = 0) => (Date.UTC(y, mo - 1, d, h, mi, s) - K.EPOCH) / 86400000;

  /* ---- 色（CSS変数から読む） ----
     light-dark() はそのままではキャンバスで使えないので、
     見えない要素に色をつけて、実際の rgb 値を読み取る */
  const cache = new Map();
  let probe = null;
  App.col = (name) => {
    if (cache.has(name)) return cache.get(name);
    if (!probe) { probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe); }
    probe.style.color = `var(--${name})`;
    const v = getComputedStyle(probe).color;
    cache.set(name, v);
    return v;
  };
  App.isDark = () => {
    const m = App.col('bg').match(/\d+(\.\d+)?/g);
    return m ? +m[0] + +m[1] + +m[2] < 300 : false;
  };
  App.onTheme = [];
  const themeChanged = () => { cache.clear(); App.onTheme.forEach((f) => f()); };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeChanged);
  if (window.MutationObserver) new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });

  /* ---- スライダー：値表示とイベント ---- */
  App.bindRange = (id, fmt, onInput) => {
    const el = document.getElementById(id);
    const out = document.querySelector(`output[for="${id}"]`);
    const upd = () => { if (out) out.textContent = fmt(+el.value); onInput && onInput(+el.value); };
    el.addEventListener('input', upd);
    upd();
    return { el, set(v) { el.value = v; upd(); }, get v() { return +el.value; } };
  };

  /* ---- グラフ描画クラス ---- */
  function niceStep(span, n) {
    const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  }
  App.niceStep = niceStep;

  class Plot {
    constructor(canvas, pad) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.pad = Object.assign({ l: 58, r: 16, t: 14, b: 42 }, pad || {});
      this.x0 = 0; this.x1 = 1; this.y0 = 0; this.y1 = 1;
    }
    /* キャンバスを表示サイズに合わせる（高DPI対応） */
    fit() {
      const r = this.c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      const w = Math.max(50, r.width), h = Math.max(50, r.height);
      if (this.c.width !== Math.round(w * dpr) || this.c.height !== Math.round(h * dpr)) {
        this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.w = w; this.h = h;
      this.ctx.clearRect(0, 0, w, h);
      return this;
    }
    range(x0, x1, y0, y1) { this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1; return this; }
    get L() { return this.pad.l; } get R() { return this.w - this.pad.r; }
    get Tp() { return this.pad.t; } get B() { return this.h - this.pad.b; }
    X(x) { return this.L + ((x - this.x0) / (this.x1 - this.x0)) * (this.R - this.L); }
    Y(y) { return this.B - ((y - this.y0) / (this.y1 - this.y0)) * (this.B - this.Tp); }
    invX(px) { return this.x0 + ((px - this.L) / (this.R - this.L)) * (this.x1 - this.x0); }
    invY(py) { return this.y0 + ((this.B - py) / (this.B - this.Tp)) * (this.y1 - this.y0); }

    axes(o = {}) {
      const c = this.ctx, ink = App.col('mute'), grid = App.col('grid');
      c.save();
      c.font = '12px "BIZ UDPGothic", sans-serif';
      c.lineWidth = 1;
      const xs = o.xstep || niceStep(this.x1 - this.x0, Math.max(3, Math.floor((this.R - this.L) / 80)));
      const ys = o.ystep || niceStep(this.y1 - this.y0, Math.max(3, Math.floor((this.B - this.Tp) / 46)));
      c.textAlign = 'center'; c.textBaseline = 'top';
      for (let x = Math.ceil(this.x0 / xs) * xs; x <= this.x1 + 1e-9; x += xs) {
        const px = this.X(x);
        c.strokeStyle = grid; c.beginPath(); c.moveTo(px, this.Tp); c.lineTo(px, this.B); c.stroke();
        c.fillStyle = ink; c.fillText(o.xfmt ? o.xfmt(x) : +x.toFixed(6), px, this.B + 6);
      }
      c.textAlign = 'right'; c.textBaseline = 'middle';
      for (let y = Math.ceil(this.y0 / ys) * ys; y <= this.y1 + 1e-9; y += ys) {
        const py = this.Y(y);
        c.strokeStyle = grid; c.beginPath(); c.moveTo(this.L, py); c.lineTo(this.R, py); c.stroke();
        c.fillStyle = ink; c.fillText(o.yfmt ? o.yfmt(y) : +y.toFixed(6), this.L - 6, py);
      }
      // ゼロ線
      if (o.zero !== false && this.y0 < 0 && this.y1 > 0) {
        c.strokeStyle = App.col('mute'); c.globalAlpha = 0.6;
        c.beginPath(); c.moveTo(this.L, this.Y(0)); c.lineTo(this.R, this.Y(0)); c.stroke(); c.globalAlpha = 1;
      }
      c.strokeStyle = App.col('mute');
      c.strokeRect(this.L, this.Tp, this.R - this.L, this.B - this.Tp);
      c.fillStyle = App.col('ink');
      if (o.xlabel) { c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(o.xlabel, (this.L + this.R) / 2, this.h - 2); }
      if (o.ylabel) {
        c.translate(this.L > 100 ? this.L - 44 : 13, (this.Tp + this.B) / 2); c.rotate(-Math.PI / 2);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.ylabel, 0, 0);
      }
      c.restore();
      return this;
    }
    clip(fn) {
      const c = this.ctx; c.save(); c.beginPath(); c.rect(this.L, this.Tp, this.R - this.L, this.B - this.Tp); c.clip(); fn(); c.restore();
    }
    line(xs, ys, color, lw = 2, dash) {
      this.clip(() => {
        const c = this.ctx; c.strokeStyle = color; c.lineWidth = lw; c.setLineDash(dash || []);
        c.beginPath(); let first = true;
        for (let i = 0; i < xs.length; i++) {
          if (!Number.isFinite(ys[i])) { first = true; continue; }
          const px = this.X(xs[i]), py = this.Y(ys[i]);
          first ? c.moveTo(px, py) : c.lineTo(px, py); first = false;
        }
        c.stroke(); c.setLineDash([]);
      });
      return this;
    }
    fn(f, color, lw = 2, dash, n = 400, xa = this.x0, xb = this.x1) {
      const xs = [], ys = [];
      for (let i = 0; i <= n; i++) { const x = xa + ((xb - xa) * i) / n; xs.push(x); ys.push(f(x)); }
      return this.line(xs, ys, color, lw, dash);
    }
    pts(xs, ys, color, r = 3.5, err) {
      this.clip(() => {
        const c = this.ctx; c.fillStyle = color; c.strokeStyle = color; c.lineWidth = 1.5;
        for (let i = 0; i < xs.length; i++) {
          const px = this.X(xs[i]), py = this.Y(ys[i]);
          if (err && err[i]) { c.beginPath(); c.moveTo(px, this.Y(ys[i] - err[i])); c.lineTo(px, this.Y(ys[i] + err[i])); c.stroke(); }
          c.beginPath(); c.arc(px, py, r, 0, 2 * Math.PI); c.fill();
        }
      });
      return this;
    }
    vline(x, color, lw = 1.5, dash = [5, 4], label) {
      const c = this.ctx, px = this.X(x);
      if (px < this.L || px > this.R) return this;
      c.save(); c.strokeStyle = color; c.lineWidth = lw; c.setLineDash(dash);
      c.beginPath(); c.moveTo(px, this.Tp); c.lineTo(px, this.B); c.stroke(); c.setLineDash([]);
      if (label) { c.fillStyle = color; c.font = '12px "BIZ UDPGothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(label, px + 4, this.Tp + 4); }
      c.restore(); return this;
    }
    band(xa, xb, color) {
      this.clip(() => { const c = this.ctx; c.fillStyle = color; c.fillRect(this.X(xa), this.Tp, this.X(xb) - this.X(xa), this.B - this.Tp); });
      return this;
    }
    label(text, x, y, color, align = 'left', base = 'bottom') {
      const c = this.ctx; c.save(); c.fillStyle = color; c.font = '13px "BIZ UDPGothic", sans-serif';
      c.textAlign = align; c.textBaseline = base; c.fillText(text, this.X(x), this.Y(y)); c.restore(); return this;
    }
  }
  App.Plot = Plot;

  /* キャンバスのサイズ変化で描き直す */
  App.watch = (canvas, draw) => {
    const ro = new ResizeObserver(() => { if (canvas.offsetParent !== null) draw(); });
    ro.observe(canvas);
    return ro;
  };

  /* 矢印（ピクセル座標） */
  App.arrow = (c, x1, y1, x2, y2, color, lw = 2.5, head = 9) => {
    const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
    c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = lw;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * Math.min(head, L) * 0.8, y2 - Math.sin(a) * Math.min(head, L) * 0.8); c.stroke();
    if (L > 2) {
      c.beginPath(); c.moveTo(x2, y2);
      c.lineTo(x2 - head * Math.cos(a - 0.4), y2 - head * Math.sin(a - 0.4));
      c.lineTo(x2 - head * Math.cos(a + 0.4), y2 - head * Math.sin(a + 0.4)); c.closePath(); c.fill();
    }
    c.restore();
  };

  /* 再生ループ（表示中のステップだけ動かす） */
  App.loop = (step, cb) => {
    let last = null, on = false;
    function f(ts) {
      if (!on) return;
      if (App.current !== step) { on = false; return; }
      const dt = last == null ? 0 : Math.min(0.05, (ts - last) / 1000); last = ts; cb(dt);
      requestAnimationFrame(f);
    }
    return {
      start() { if (on) return; on = true; last = null; requestAnimationFrame(f); },
      stop() { on = false; },
      get on() { return on; }
    };
  };

  /* 乱数（再現可能） */
  App.rng = (seed) => {
    let s = seed >>> 0;
    const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { u, n() { return Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()); } };
  };
})();
