/* Direction 7: shared helpers for every section's v7.
   Z7.art(host, opts) keeps one drawing alive only while its variant is shown, on screen and the tab is visible;
   it either fills a small source canvas that TacitAscii.post() turns into characters, or paints glyph layers itself.
   Pixel ratio capped at 2; with prefers-reduced-motion each drawing is one still frame. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const measure = (s) => (window.TacitAscii ? TacitAscii.measure(s) : { w: s * 0.6, h: Math.round(s * 1.32), size: s });
  const prop = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  const colors = (el) => ({ base: prop(el, '--ink-3', '#86878D'), ink: prop(el, '--ink', '#E4E4E1'), dim: prop(el, '--ink-2', '#9A9BA1'), sig: prop(el, '--signal', '#F7931A') });

  /* paint glyph layers: [[color, alpha, [c, r, ch, c, r, ch ...]], ...] */
  function paint(ctx, m, layers, ox = 0, oy = 0) {
    ctx.font = FONT(m.size);
    ctx.textBaseline = 'top';
    for (const [color, alpha, arr] of layers) {
      if (!arr.length) continue;
      ctx.fillStyle = color; ctx.globalAlpha = alpha;
      for (let i = 0; i < arr.length; i += 3) ctx.fillText(arr[i + 2], ox + arr[i] * m.w, oy + arr[i + 1] * m.h);
    }
    ctx.globalAlpha = 1;
  }

  /* opts: size (px or fn of width), fps, res ('cell' | number = scale of the pixel size), draw(S, t) -> true to post() src */
  function art(host, o) {
    const cv = host.querySelector('canvas') || host.appendChild(Object.assign(document.createElement('canvas'), { ariaHidden: 'true' }));
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d');
    const src = document.createElement('canvas');
    const sx = src.getContext('2d', { willReadFrequently: true });
    const S = { host, cv, ctx, src, sx, W: 0, H: 0, dpr: 1, m: null, cols: 0, rows: 0, col: colors(host), ptr: null };
    let raf = 0, t = Math.random() * 20, last = 0, acc = 0, onScreen = false;
    const fps = o.fps || 24;

    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      S.dpr = Math.min(2, devicePixelRatio || 1);
      S.W = r.width; S.H = r.height;
      cv.width = Math.round(S.W * S.dpr); cv.height = Math.round(S.H * S.dpr);
      const size = typeof o.size === 'function' ? o.size(S.W, S.H) : o.size || 12;
      S.m = measure(size);
      S.cols = Math.ceil(S.W / S.m.w); S.rows = Math.ceil(S.H / S.m.h);
      if (o.res === 'cell') { src.width = S.cols; src.height = S.rows; S.k = 1; }
      else { S.k = (o.res || 0.5) * S.dpr; src.width = Math.max(1, Math.round(S.W * S.k)); src.height = Math.max(1, Math.round(S.H * S.k)); }
      S.col = colors(host);
      o.resize && o.resize(S);
      return true;
    }
    function draw() {
      if (!S.W && !resize()) return;
      const post = o.draw(S, t);
      if (post && window.TacitAscii) {
        TacitAscii.post(src, cv, { W: S.W, H: S.H, dpr: S.dpr, size: S.m.size, base: S.col.base, ink: S.col.ink, sig: S.col.sig });
      }
    }
    const live = () => onScreen && !document.hidden && host.offsetParent !== null;
    function frame(now) {
      raf = 0;
      if (!live()) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now; acc += dt;
      if (acc < 1 / fps) return;
      t += acc; acc = 0;
      draw();
    }
    function start() {
      if (raf || !live()) return;
      if (!resize()) return;
      draw();
      if (!reduce && !o.still) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) draw(); }).observe(host);
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; onScreen ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { S.W = 0; start(); } }); });
    document.addEventListener('tacit:theme', () => { S.col = colors(host); if (S.W) draw(); });
    if (o.pointer && !reduce) {
      host.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); S.ptr = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }, { passive: true });
      host.addEventListener('pointerleave', () => { S.ptr = null; });
    }
    return { S, draw, start, stop, get t() { return t; }, set t(v) { t = v; } };
  }

  /* an image (token mark) as coloured glyphs, the way the app strikes a mark across a field */
  const RAMP = "'-+/\\|!*=%#&$@";
  function img(src) { return new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; }); }

  window.Z7 = { art, paint, measure, colors, FONT, reduce, RAMP, img };
})();
