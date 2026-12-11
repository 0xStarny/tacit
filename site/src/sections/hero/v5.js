/* Hero, direction 5: the last Bitcoin blocks, live from mempool.space, drawn as characters through TacitAscii.post().
   Newest block on the right, then the next block's slot. A block fills with its transaction count (up to 5,000),
   each row as dense as the fees paid at that height of the block. When a block lands the chain slides one place left.
   Calm motion: the fill on arrival, the slide, a slow shimmer of a few characters. Reduced motion: a still frame. */
(() => {
  const v = document.querySelector('#hero > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const band = v.querySelector('.hx5-chain'), cv = band.querySelector('canvas');
  const ls = band.querySelector('.hx5-ls'), ln = band.querySelector('.hx5-ln');
  const ref = v.querySelector('.hx5-box');
  const src = document.createElement('canvas'), sx = src.getContext('2d');
  const SIZE = 9, PAD = 6, FULL = 5000, SLIDE = 1500, GROW = 1200;
  const PCT = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
  const fmt = D5.fmt;
  let W = 0, H = 0, T = 0, G = 0, R = 0, cw = 6, ch = 12;
  let blocks = [], shiftN = 0, shiftT0 = -1e9, grow = new Map();
  let raf = 0, inView = false, last = 0, labelsFor = '';

  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
  const lvl = (f) => 0.46 + 0.54 * Math.min(1, Math.max(0, Math.log(Math.max(f, 1)) / Math.log(40)));
  function feeAt(b, p) {
    const r = b.range;
    if (!Array.isArray(r) || r.length < 2) return b.median || 1;
    const ps = r.length === 7 ? PCT : r.map((_, i) => i / (r.length - 1));
    for (let i = 1; i < r.length; i++) if (p <= ps[i]) { const t = (p - ps[i - 1]) / (ps[i] - ps[i - 1] || 1); return r[i - 1] + (r[i] - r[i - 1]) * t; }
    return r[r.length - 1];
  }

  function geom() {
    const r = band.getBoundingClientRect();
    if (!r.width) return false;
    W = Math.round(r.width);
    T = Math.round(Math.min(168, Math.max(96, W * 0.094)));
    G = Math.round(T * 0.24);
    H = T + PAD * 2;
    const rr = ref.getBoundingClientRect();
    R = Math.round(rr.right - r.left);
    if (!(R > T + 8) || R > W) R = W - 20;
    band.style.setProperty('--hx5-h', H + 'px');
    band.style.setProperty('--hx5-t', T + 'px');
    src.width = W; src.height = H;
    const m = window.TacitAscii ? TacitAscii.measure(SIZE) : { w: 5.4, h: 12 };
    cw = W / Math.ceil(W / m.w); ch = H / Math.ceil(H / m.h);
    labelsFor = '';
    return true;
  }

  const slideOff = (now) => (shiftN && now - shiftT0 < SLIDE ? (1 - ease((now - shiftT0) / SLIDE)) * shiftN * (T + G) : 0);
  const grown = (h, now) => { const t0 = grow.get(h); if (t0 == null || D5.reduce) return 1; return ease((now - t0) / GROW); };
  const xOf = (i) => R - T - (i + 1) * (T + G);

  function frameRect(x, y, s, a) {
    sx.globalAlpha = a;
    sx.fillRect(x, y, s, 2); sx.fillRect(x, y + s - 2, s, 2);
    sx.fillRect(x, y, 2, s); sx.fillRect(x + s - 2, y, 2, s);
  }

  function draw(now) {
    if (!W && !geom()) return;
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.clearRect(0, 0, W, H);
    sx.fillStyle = '#fff';
    const off = slideOff(now), mid = PAD + T / 2;
    const xn = R - T;
    // the next block's slot: an outline, nothing in it yet
    frameRect(xn, PAD, T, 1); frameRect(xn + 2, PAD + 2, T - 4, 0.6);
    blocks.forEach((b, i) => {
      const x = xOf(i) + off;
      if (x + T + G < 0 || x > W) return;
      // the link to the block after it
      sx.globalAlpha = 0.5;
      sx.fillRect(x + T, mid - 1, (i === 0 ? xn - (x + T) : G), 2);
      // the block: its outline, then its fill from the bottom
      frameRect(x, PAD, T, 0.9);
      const inner = T - 8, full = Math.min(1, (b.tx || 0) / FULL), hf = Math.round(inner * full * grown(b.height, now));
      for (let y = 0; y < hf; y += 2) {
        const p = full > 0 ? y / (inner * full) : 0;
        sx.globalAlpha = lvl(feeAt(b, Math.min(1, p)));
        sx.fillRect(x + 4, PAD + T - 4 - y - 2, T - 8, 2);
      }
      // a slow shimmer: a few cells of the fill step up one glyph
      if (!D5.reduce && hf > ch) {
        const n = Math.max(1, Math.round((T * hf) / (cw * ch) * 0.025));
        for (let k = 0; k < n; k++) {
          const cx = Math.floor((x + 3 + Math.random() * (T - 6)) / cw) * cw, cy = Math.floor((PAD + T - 3 - Math.random() * hf) / ch) * ch;
          sx.globalAlpha = 0.16; sx.fillRect(cx, cy, cw, ch);
        }
      }
    });
    sx.globalAlpha = 1;
    ls.style.transform = off ? `translateX(${off}px)` : '';
    D5.post(src, cv, W, H, SIZE, v);
  }

  function labels() {
    const key = W + ':' + blocks.map((b) => b.height).join(',');
    if (key === labelsFor) return;
    labelsFor = key;
    ls.innerHTML = blocks.map((b, i) => {
      const x = xOf(i);
      if (x + T < 0) return '';
      return `<div class="hx5-l" style="transform:translateX(${x}px)"><b>${fmt.int(b.height)}</b><span>${fmt.int(b.tx || 0)} tx</span><span>${b.median != null ? fmt.fee(b.median) + ' sat/vB' : ''}</span><span class="q" data-ts="${b.ts}">${fmt.short(Date.now() / 1000 - b.ts)} ago</span></div>`;
    }).join('');
    ln.style.transform = `translateX(${R - T}px)`;
  }
  function ages() { ls.querySelectorAll('[data-ts]').forEach((el) => { el.textContent = fmt.short(Date.now() / 1000 - +el.dataset.ts) + ' ago'; }); }

  function update(list) {
    if (!Array.isArray(list) || !list.length) { if (!blocks.length) { labels(); kick(); } return; }
    const fresh = list.slice(0, 15), top = blocks[0]?.height, now = performance.now();
    const n = top ? fresh.findIndex((b) => b.height === top) : -1;
    if (!top) fresh.forEach((b, i) => grow.set(b.height, now + 200 + (fresh.length - 1 - i) * 70));
    else if (n > 0) {
      if (inView && !D5.reduce) { shiftN = Math.min(n, 4); shiftT0 = now; }
      fresh.slice(0, n).forEach((b) => grow.set(b.height, now + SLIDE * 0.55));
    }
    blocks = fresh;
    if (W) labels();
    kick();
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const moving = now - shiftT0 < SLIDE || [...grow.values()].some((t0) => now - t0 < GROW);
    if (!moving && now - last < 220) return;
    last = now;
    draw(now);
  }
  function kick() {
    if (!inView || v.hidden) return;
    if (D5.reduce) { draw(performance.now()); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  new IntersectionObserver((es) => { inView = es[0].isIntersecting; inView ? kick() : stop(); }).observe(band);
  new ResizeObserver(() => { if (v.hidden) return; if (geom()) { labels(); draw(performance.now()); } }).observe(band);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : kick()));
  document.addEventListener('tacit:theme', () => { if (!v.hidden && W) draw(performance.now()); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section !== 'hero' && d.section !== '*') return;
    if (v.hidden) { stop(); return; }
    D5.need(['tip', 'blocks', 'fees', 'px', 'farm']);
    requestAnimationFrame(() => { if (geom()) { labels(); draw(performance.now()); } kick(); });
  });
  D5.on('blocks', update);
  D5.on('second', ages);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!v.hidden && geom()) { labels(); draw(performance.now()); } });
})();
