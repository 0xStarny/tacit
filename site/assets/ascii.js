/* Tacit ASCII layer.
   - [data-ascii="flow|mark|hatch|micro"] gets a canvas of monospace characters behind its content.
     Options: data-ascii-size (px, default 13), data-ascii-fade (y | x | xy | none),
     data-ascii-cy (mark centre, fraction of height), data-ascii-scale (mark size), data-ascii-fit (contain | width),
     data-ascii-notes (flow: how many orange notes travel through it).
   - TacitAscii.post(src, view, opts) redraws any canvas as characters (used by the hero's two chains).
   - A small lattice tile is exposed as --ascii-tile for the page margins (see tokens.css).
   Never put reading text on a flow: art and text live in separate zones. */
(() => {
  const RAMP = ' -~=+*x%#@';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const metrics = new Map();
  function measure(size) {
    if (metrics.has(size)) return metrics.get(size);
    const c = document.createElement('canvas').getContext('2d');
    c.font = FONT(size);
    const m = { w: c.measureText('M').width || size * 0.6, h: Math.round(size * 1.32), size };
    metrics.set(size, m);
    return m;
  }
  const prop = (el, name, fb) => (getComputedStyle(el).getPropertyValue(name).trim() || fb);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* the Tacit logo (ring and t, 32 units), rasterised once per size; returns per-cell coverage of ring and t */
  function logoCells(W, H, m, mode, k, cy) {
    const R = 2, cw = Math.ceil(W / R), ch = Math.ceil(H / R);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true });
    const s = (mode === 'width' ? W / 32 : Math.min(W / 32, H / 32) * k) / R;
    const ox = (cw - 32 * s) / 2, oy = mode === 'width' ? 0 : ch * cy - 16 * s;
    x.setTransform(s, 0, 0, s, ox, oy);
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#f00'; x.lineWidth = 2.5; x.beginPath(); x.arc(16, 16, 13, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#0f0'; x.lineWidth = 2.8; x.beginPath(); x.moveTo(17.5, 7); x.lineTo(13, 22.5); x.quadraticCurveTo(13, 25, 18, 24); x.stroke();
    x.lineWidth = 2.4; x.beginPath(); x.moveTo(10, 11); x.lineTo(21, 11); x.stroke();
    const d = x.getImageData(0, 0, cw, ch).data;
    const cols = Math.ceil(W / m.w), rows = Math.ceil(H / m.h);
    const ring = new Float32Array(cols * rows), tee = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const x0 = Math.floor(q * m.w / R), x1 = Math.min(cw, Math.ceil((q + 1) * m.w / R));
      const y0 = Math.floor(r * m.h / R), y1 = Math.min(ch, Math.ceil((r + 1) * m.h / R));
      let a = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * cw + xx) * 4; a += d[i]; b += d[i + 1]; n++; }
      if (n) { ring[r * cols + q] = a / n / 255; tee[r * cols + q] = b / n / 255; }
    }
    return { ring, tee, cols };
  }

  function flowValue(c, r, t) {
    const x = c * 0.62, y = r * 1.32;
    return 0.5
      + 0.27 * Math.sin(x * 0.115 + t * 0.5 + 1.6 * Math.sin(y * 0.085 + t * 0.29))
      + 0.23 * Math.sin(y * 0.105 - t * 0.41 + 1.3 * Math.cos(x * 0.07 - t * 0.23));
  }

  function Host(el) {
    const mode = el.dataset.ascii;
    const size = +el.dataset.asciiSize || 13;
    const fadeMode = el.dataset.asciiFade || (mode === 'flow' ? 'y' : 'none');
    const cv = document.createElement('canvas');
    cv.className = 'ascii-cv';
    cv.setAttribute('aria-hidden', 'true');
    el.prepend(cv);
    el.classList.add('ascii-host');
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, m = measure(size);
    let raf = 0, onScreen = false, t = Math.random() * 60, last = 0, acc = 0, col = {};
    let notes = [], logo = null;
    const animated = !reduce && (mode === 'flow' || mode === 'mark');

    function colors() {
      col = {
        base: prop(el, '--ascii', prop(el, '--tint', '#6B7898')),
        ink: prop(el, '--ascii-ink', prop(el, '--ink', '#ECEEF3')),
        sig: prop(el, '--signal', '#F7931A'),
      };
    }
    function resize() {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      m = measure(size);
      cols = Math.ceil(W / m.w); rows = Math.ceil(H / m.h);
      const n = +el.dataset.asciiNotes || (mode === 'flow' ? Math.max(2, Math.round(rows / 7)) : 0);
      notes = Array.from({ length: n }, (_, i) => ({ r: Math.floor((i + 0.5) * rows / n + (Math.random() - 0.5) * 2), c0: Math.random() * cols, v: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5) }));
      return true;
    }
    function fade(c, r) {
      let f = 1;
      if (fadeMode.includes('y')) f *= smooth(0, 0.24, r / rows) * smooth(0, 0.24, 1 - r / rows);
      if (fadeMode.includes('x')) f *= smooth(0, 0.16, c / cols) * smooth(0, 0.16, 1 - c / cols);
      return f;
    }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = FONT(size);
      ctx.textBaseline = 'top';
      const L = { low: [], mid: [], high: [], ink: [], sig: [], sigSoft: [] };
      const put = (layer, c, r, ch) => layer.push(c, r, ch);

      if (mode === 'flow') {
        const hot = new Map();
        for (const n of notes) {
          const pos = ((n.c0 + n.v * t) % cols + cols) % cols;
          const head = Math.round(pos);
          hot.set(n.r * 10000 + head, 2);
          for (let k = 1; k <= 4; k++) {
            const cc = ((head - Math.sign(n.v) * k) % cols + cols) % cols;
            if (!hot.has(n.r * 10000 + cc)) hot.set(n.r * 10000 + cc, 1);
          }
        }
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const f = fade(c, r);
            if (f <= 0.02) continue;
            const h = hot.get(r * 10000 + c);
            if (h === 2) { put(L.sig, c, r, '@'); continue; }
            if (h === 1) { put(L.sigSoft, c, r, '#'); continue; }
            const v = Math.pow(Math.max(0, flowValue(c, r, t)), 1.45) * f;
            const i = Math.min(RAMP.length - 1, Math.floor(v * RAMP.length));
            if (i <= 0) continue;
            put(v < 0.38 ? L.low : v < 0.62 ? L.mid : L.high, c, r, RAMP[i]);
          }
        }
      } else if (mode === 'mark') {
        if (!logo || logo.W !== W || logo.H !== H) {
          logo = logoCells(W, H, m, el.dataset.asciiFit || 'contain', +el.dataset.asciiScale || 0.86, +el.dataset.asciiCy || 0.5);
          logo.W = W; logo.H = H;
        }
        const bg = el.dataset.asciiBg === 'hatch';
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const i = r * logo.cols + c, a = logo.ring[i] || 0, b = logo.tee[i] || 0;
            if (a < 0.12 && b < 0.12) {
              if (bg && ((c + 2 * r) % 6 === 0 || ((c - 2 * r) % 6 + 6) % 6 === 0)) put(L.low, c, r, (c + 2 * r) % 6 === 0 ? '/' : '\\');
              continue;
            }
            const w = Math.sin(c * 0.5 + r * 0.8 - t * 1.6) + 0.5 * Math.sin(r * 1.1 - c * 0.3 + t * 0.9);
            const v = Math.max(a, b);
            const ch = v > 0.55 ? (w > 0.6 ? '@' : w > -0.3 ? '#' : '%') : v > 0.3 ? (w > 0 ? '%' : 'x') : (w > 0 ? '+' : '=');
            put(b >= a ? L.sig : L.ink, c, r, ch);
          }
        }
      } else if (mode === 'hatch') {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const f = fade(c, r);
            if (f <= 0.05) continue;
            const a = (c + 2 * r) % 6 === 0, b = ((c - 2 * r) % 6 + 6) % 6 === 0;
            if (a || b) put(f > 0.6 ? L.mid : L.low, c, r, a && b ? 'X' : a ? '/' : '\\');
          }
        }
      } else if (mode === 'micro') {
        const word = 'tacit ';
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * 3;
          for (let c = 0; c < cols; c++) {
            const ch = word[(c + off) % word.length];
            if (ch !== ' ' && fade(c, r) > 0.05) put(L.low, c, r, ch);
          }
        }
      }

      const paint = (arr, color, alpha) => {
        if (!arr.length) return;
        ctx.fillStyle = color; ctx.globalAlpha = alpha;
        for (let i = 0; i < arr.length; i += 3) ctx.fillText(arr[i + 2], arr[i] * m.w, arr[i + 1] * m.h);
      };
      paint(L.low, col.base, 0.3);
      paint(L.mid, col.base, 0.55);
      paint(L.high, col.base, 0.85);
      paint(L.ink, col.ink, 0.9);
      paint(L.sigSoft, col.sig, 0.55);
      paint(L.sig, col.sig, 1);
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now; acc += dt;
      if (acc < 1 / 24) return;
      t += acc; acc = 0;
      draw();
    }
    function start() {
      if (raf || !onScreen || el.offsetParent === null) return;
      if (!W && !resize()) return;
      draw();
      if (animated) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    function refresh() { colors(); if (resize()) draw(); }

    colors();
    new ResizeObserver(() => { if (resize()) draw(); }).observe(el);
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; onScreen ? start() : stop(); }, { rootMargin: '60px' }).observe(el);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (el.offsetParent !== null) { refresh(); start(); } }); });
    document.addEventListener('tacit:theme', () => { colors(); if (W) draw(); });
    return { refresh, start, stop };
  }

  /* any canvas, redrawn as characters */
  const small = document.createElement('canvas');
  const sctx = small.getContext('2d', { willReadFrequently: true });
  function post(src, view, o) {
    const m = measure(o.size || 12);
    const cols = Math.ceil(o.W / m.w), rows = Math.ceil(o.H / m.h);
    if (small.width !== cols || small.height !== rows) { small.width = cols; small.height = rows; }
    sctx.clearRect(0, 0, cols, rows);
    sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, cols, rows);
    const d = sctx.getImageData(0, 0, cols, rows).data;
    const v = view.getContext('2d');
    v.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    v.clearRect(0, 0, o.W, o.H);
    v.font = FONT(m.size);
    v.textBaseline = 'top';
    const L = [[], [], [], [], []];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4;
        const a = d[i + 3] / 255;
        if (a < 0.05) continue;
        const R = d[i], G = d[i + 1], B = d[i + 2];
        const lum = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
        const val = Math.min(1, a * (0.42 + 0.7 * lum));
        const k = Math.min(RAMP.length - 1, Math.max(1, Math.round(val * (RAMP.length - 1))));
        const orange = R > 150 && R - B > 80;
        const layer = orange ? (val > 0.45 ? 4 : 3) : val < 0.35 ? 0 : val < 0.6 ? 1 : 2;
        L[layer].push(c, r, orange && val > 0.45 ? '#' : RAMP[k]);
      }
    }
    const spec = [[o.base, 0.38], [o.base, 0.65], [o.ink || o.base, 0.95], [o.sig, 0.6], [o.sig, 1]];
    L.forEach((arr, li) => {
      if (!arr.length) return;
      v.fillStyle = spec[li][0]; v.globalAlpha = spec[li][1];
      for (let i = 0; i < arr.length; i += 3) v.fillText(arr[i + 2], arr[i] * m.w, arr[i + 1] * m.h);
    });
    v.globalAlpha = 1;
  }

  /* the margin lattice, a mask tile */
  function tile() {
    const size = 11, m = measure(size), dp = Math.min(2, devicePixelRatio || 1);
    const cols = 12, rows = 6;
    const c = document.createElement('canvas');
    c.width = Math.round(cols * m.w * dp); c.height = Math.round(rows * m.h * dp);
    const x = c.getContext('2d');
    x.scale(dp, dp); x.font = FONT(size); x.textBaseline = 'top'; x.fillStyle = '#000';
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = (k + 2 * r) % 6 === 0, b = ((k - 2 * r) % 6 + 6) % 6 === 0;
      if (a || b) x.fillText(a && b ? 'X' : a ? '/' : '\\', k * m.w, r * m.h);
    }
    const root = document.documentElement.style;
    root.setProperty('--ascii-tile', `url(${c.toDataURL()})`);
    root.setProperty('--ascii-tw', `${cols * m.w}px`);
    root.setProperty('--ascii-th', `${rows * m.h}px`);
    document.documentElement.classList.add('ascii-ready');
  }

  function boot() {
    metrics.clear();
    tile();
    document.querySelectorAll('[data-ascii]').forEach((el) => { if (!el._ascii) el._ascii = Host(el); });
  }
  window.TacitAscii = { post, measure, boot };
  const go = () => (document.fonts && document.fonts.ready ? document.fonts.ready.then(boot) : boot());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
