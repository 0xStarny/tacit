/* ---- direction 6 ---- */
/* Direction 6: shared helpers. Art zones are drawn on a small offscreen canvas and redrawn as characters with
   TacitAscii.post(), like the app's menu art. A zone runs only while its variant is shown and on screen, at 24 frames
   a second, and draws one still frame under prefers-reduced-motion. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prop = (el, n, fb) => (getComputedStyle(el).getPropertyValue(n).trim() || fb);

  function art(host, draw, o = {}) {
    const A = window.TacitAscii;
    if (!A || !host) return null;
    const size = o.size || 12, k = o.k || 2;
    const view = document.createElement('canvas');
    view.className = 'd6-cv'; view.setAttribute('aria-hidden', 'true');
    host.prepend(view);
    const src = document.createElement('canvas'), sx = src.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, on = false, t = o.t0 || 0, last = 0, acc = 0, col = null;
    const st = {};
    function colors() { col = { base: prop(host, '--tint', '#7C7D85'), ink: prop(host, '--ink', '#E4E4E1'), sig: prop(host, '--signal', '#F7931A') }; }
    function resize() {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      view.width = Math.round(W * dpr); view.height = Math.round(H * dpr);
      src.width = Math.max(1, Math.round(W / k)); src.height = Math.max(1, Math.round(H / k));
      return true;
    }
    function frame() {
      if (!W) return;
      if (!col) colors();
      sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, src.width, src.height);
      sx.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
      st.t = t;
      draw(sx, W, H, t, st);
      A.post(src, view, { W, H, dpr, size, base: col.base, ink: col.ink, sig: col.sig });
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; acc += dt;
      if (acc < 1 / 24) return;
      t += acc; acc = 0; frame();
    }
    const visible = () => on && host.offsetParent !== null && !document.hidden;
    function start() {
      if (raf || !visible()) return;
      if (!W && !resize()) return;
      frame();
      if (!reduce && !o.still) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) frame(); }).observe(host);
    new IntersectionObserver((es) => { on = es[0].isIntersecting; on ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { colors(); if (resize()) frame(); start(); } }); });
    document.addEventListener('tacit:theme', () => { colors(); frame(); });
    return { start, stop, redraw: frame, state: st, reduce };
  }

  /* a token's mark as a canvas, its dark disc taken out so only the ring and the letter print */
  const icons = {};
  function icon(id, onready) {
    const e = icons[id] || (icons[id] = { ready: false, c: document.createElement('canvas'), wait: [] });
    if (e.ready) return e.c;
    if (onready) e.wait.push(onready);
    if (!e.img) {
      e.img = new Image();
      e.img.onload = () => {
        const S = 256; e.c.width = e.c.height = S;
        const x = e.c.getContext('2d', { willReadFrequently: true });
        x.drawImage(e.img, 0, 0, S, S);
        const d = x.getImageData(0, 0, S, S), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const l = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255; if (l < 0.16) p[i + 3] = 0; }
        x.putImageData(d, 0, 0);
        e.ready = true; e.wait.forEach((f) => f()); e.wait = [];
      };
      e.img.src = 'assets/tokens/' + id + '.svg';
    }
    return null;
  }

  /* a sideways strip: the items twice, so the loop is seamless; its speed follows its length */
  function marquee(root) {
    root.querySelectorAll('.d6-marq-track').forEach((tr) => {
      if (!tr.dataset.dup) {
        tr.dataset.dup = '1';
        [...tr.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); tr.appendChild(c); });
      }
      requestAnimationFrame(() => { const w = tr.scrollWidth / 2; if (w) tr.style.setProperty('--d6-marq-dur', Math.round(w / 38) + 's'); });
      const box = tr.parentElement;
      new IntersectionObserver((es) => box.classList.toggle('paused', !es[0].isIntersecting)).observe(box);
    });
  }

  /* tabs in the app's manner: arrow keys move, one panel shown; optional auto advance that pauses on hover and focus */
  function tabs(list, panels, o = {}) {
    const btns = [...list.querySelectorAll('[role="tab"]')];
    let i = 0, timer = 0, held = false, live = false;
    function pick(n, user) {
      i = (n + btns.length) % btns.length;
      btns.forEach((b, j) => { const on = j === i; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.remove('run'); });
      panels.forEach((p, j) => { p.hidden = j !== i; });
      if (o.onpick) o.onpick(i, btns[i]);
      if (user) { held = true; stop(); }
      if (live && !held) run();
    }
    function run() {
      stop();
      if (reduce || !o.every) return;
      const b = btns[i];
      void b.offsetWidth; b.classList.add('run');
      b.style.setProperty('--d6-every', o.every + 'ms');
      timer = setTimeout(() => pick(i + 1), o.every);
    }
    function stop() { clearTimeout(timer); timer = 0; btns.forEach((b) => b.classList.remove('run')); }
    btns.forEach((b, j) => {
      b.addEventListener('click', () => pick(j, true));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); pick(i + d, true); btns[i].focus(); }
      });
    });
    const area = o.area || list;
    area.addEventListener('pointerenter', () => { held = true; stop(); });
    area.addEventListener('pointerleave', () => { held = false; if (live) run(); });
    new IntersectionObserver((es) => { live = es[0].isIntersecting && area.offsetParent !== null; live && !held ? run() : stop(); }, { threshold: 0.35 }).observe(area);
    pick(0);
    return { pick, get i() { return i; } };
  }

  window.TacitD6 = { art, icon, marquee, tabs, reduce, prop };
})();

/* ---- direction 7 ---- */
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

/* ---- hero v6 ---- */
/* Hero, direction 6: Tacit's mark rising under the panel's edge, in characters, like a sun on the horizon. Quiet on
   purpose: faint rings drift slowly outward, the disc holds a still tint, and the t is the only orange. The mark rises
   once when first shown, then only the rings move. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#hero > .v[data-v="6"]');
  if (!D || !root) return;

  const host = root.querySelector('.h6-art');
  const TAU = Math.PI * 2, PI = Math.PI;
  const ease = (u) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
  let rise0 = null;

  D.art(host, (x, W, H, t) => {
    if (rise0 === null) rise0 = t;
    const rise = D.reduce ? 1 : ease((t - rise0) / 3.2);
    const R = Math.max(90, Math.min(W * 0.26, (H * 0.88) / 0.78));
    const cx = W / 2, cy = H + R * 0.22 + (1 - rise) * R * 0.9;
    const far = Math.hypot(Math.max(cx, W - cx), cy) + 40;
    const gap = Math.max(30, R * 0.13), ph = (t * 4) % gap;
    x.lineCap = 'butt';

    /* the horizon: sparse rings drifting outward, fading with distance */
    x.lineWidth = Math.max(4, gap * 0.22);
    for (let k = 0; ; k++) {
      const r = R + gap * 1.4 + k * gap + ph;
      if (r > far) break;
      const f = 1 - (r - R) / (far - R);
      x.strokeStyle = `rgba(235,235,232,${0.05 + 0.4 * f * f})`;
      x.beginPath(); x.arc(cx, cy, r, PI, TAU); x.stroke();
    }

    /* the disc: a still, faint tint */
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
    x.fillStyle = 'rgba(235,235,232,.08)'; x.fillRect(0, 0, W, H);
    x.restore();

    /* the ring */
    x.strokeStyle = 'rgba(244,244,241,.7)'; x.lineWidth = Math.max(14, R * 0.075);
    x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();

    /* the t, in orange, on the logo's own 32 grid (ring r = 13 at 16,16) */
    const s = R / 13, ox = cx - 16 * s, oy = cy - 16 * s;
    x.strokeStyle = '#F7931A'; x.lineCap = 'round'; x.lineJoin = 'round';
    x.lineWidth = 2.8 * s;
    x.beginPath(); x.moveTo(ox + 17.5 * s, oy + 7 * s); x.lineTo(ox + 13 * s, oy + 22.5 * s);
    x.quadraticCurveTo(ox + 13 * s, oy + 25 * s, ox + 18 * s, oy + 24 * s); x.stroke();
    x.lineWidth = 2.4 * s;
    x.beginPath(); x.moveTo(ox + 10 * s, oy + 11 * s); x.lineTo(ox + 21 * s, oy + 11 * s); x.stroke();
  }, { size: 12, k: 2 });
})();

/* ---- hero v7 ---- */
/* Hero v7: a slow, sparse mesh of light drawn in characters in the panel's right column, with one orange note
   crossing it from the Bitcoin side to the Ethereum side (the only orange). No words ever sit on it. Its edge
   toward the copy thins out, so the field reads as bleeding off the panel's corner. Half the earlier speed. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const host = root.querySelector('.z7h-art');
  let img = null;

  const lights = [
    { x: .34, y: .26, ax: .16, ay: .12, w: .21, s: .9, r: .40, k: 1 },
    { x: .70, y: .18, ax: .18, ay: .10, w: .13, s: 1.7, r: .32, k: .9 },
    { x: .80, y: .62, ax: .12, ay: .18, w: .17, s: 3.1, r: .38, k: 1 },
    { x: .40, y: .74, ax: .20, ay: .10, w: .11, s: 4.4, r: .34, k: .8 },
  ];
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  Z7.art(host, {
    section: 'hero', res: 'cell', fps: 12, pointer: true,
    size: (W) => (W > 900 ? 14 : W > 500 ? 12 : 11),
    resize: (S) => { img = S.sx.createImageData(S.cols, S.rows); },
    draw(S, t0) {
      const t = t0 * 0.45;
      if (!img || img.width !== S.cols || img.height !== S.rows) img = S.sx.createImageData(S.cols, S.rows);
      const d = img.data, C = S.cols, R = S.rows, asp = S.H / S.W;
      const phone = S.W > S.H * 1.6;
      const px = S.ptr ? S.ptr.x - .5 : 0, py = S.ptr ? S.ptr.y - .5 : 0;
      const L = lights.map((l) => ({ x: l.x + l.ax * Math.sin(t * l.w + l.s) + px * .05, y: l.y + l.ay * Math.cos(t * l.w * 1.3 + l.s) + py * .05, r2: l.r * l.r, k: l.k }));
      /* the note: crosses left to right about every 30 seconds along a gentle wave */
      const ph = (t / 14) % 1, nx = -0.1 + ph * 1.2, ny = .42 + .14 * Math.sin(ph * Math.PI * 2 + 1);
      for (let r = 0; r < R; r++) {
        const y = r / R;
        /* thin out toward the bottom edge (desktop) or the headline below (phone) */
        const fy = 1 - smooth(phone ? .62 : .82, 1, y);
        for (let c = 0; c < C; c++) {
          const x = c / C, i = (r * C + c) * 4;
          const fx = phone ? 1 : smooth(0, .16, x);
          let v = 0;
          for (const l of L) { const dx = x - l.x, dy = (y - l.y) * asp; v += l.k * Math.exp(-(dx * dx + dy * dy) / l.r2 * 2.2); }
          const band = 0.5 + 0.5 * Math.sin((x * 9 + y * 5) + v * 6 - t * .35);
          v = Math.min(1, v * (0.5 + 0.55 * band)) * fx * fy;
          const ndx = (x - nx), ndy = (y - ny) * asp;
          const trail = ndx < 0 && ndx > -0.32 ? Math.exp(-(ndy * ndy) / 0.00035) * (1 + ndx / 0.32) : 0;
          const head = Math.exp(-(ndx * ndx + ndy * ndy) / 0.0007);
          const o = Math.max(head, trail * .8) * Math.min(fx * 1.4, 1) * fy;
          if (o > 0.18) { d[i] = 247; d[i + 1] = 147; d[i + 2] = 26; d[i + 3] = Math.min(255, 90 + o * 120); }
          else { const vv = Math.pow(v, 1.5), g = 140 + vv * 80; d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = v < 0.14 ? 0 : vv * 120; }
        }
      }
      S.sx.putImageData(img, 0, 0);
      return true;
    },
  });
})();

/* ---- actions v6 ---- */
/* Product, direction 6: every action shown at once. Each dark tile traces the app's menu glyph in characters once,
   slowly, the first time its row comes into view; afterwards only a very slow, faint light crosses it. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#actions > .v[data-v="6"]');
  if (!D || !root) return;

  function shapes(key) {
    const t = document.createElement('template');
    t.innerHTML = window.Tacit?.svg ? Tacit.svg(key) : '';
    return [...t.content.querySelectorAll('path,circle,ellipse,rect,line,polyline')].map((n) => {
      const a = (k) => +n.getAttribute(k);
      if (n.tagName === 'path') return new Path2D(n.getAttribute('d'));
      const p = new Path2D();
      if (n.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      else if (n.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      else if (n.tagName === 'line') { p.moveTo(a('x1'), a('y1')); p.lineTo(a('x2'), a('y2')); }
      else if (n.tagName === 'polyline') { const q = n.getAttribute('points').trim().split(/[\s,]+/).map(Number); for (let i = 0; i < q.length; i += 2) i ? p.lineTo(q[i], q[i + 1]) : p.moveTo(q[i], q[i + 1]); }
      else p.rect(a('x'), a('y'), a('width'), a('height'));
      return p;
    });
  }

  root.querySelectorAll('.a6-row').forEach((row) => {
    const host = row.querySelector('.a6-tile');
    const ps = shapes(row.dataset.g);
    let seen = D.reduce ? 1 : 0, t0 = D.reduce ? -1e9 : 0;
    const art = D.art(host, (x, W, H, t) => {
      const s = H / 24 * 0.62;
      x.save();
      x.translate((W - 24 * s) / 2, (H - 24 * s) / 2); x.scale(s, s);
      x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.2; x.strokeStyle = '#fff';
      const since = t - t0;
      ps.forEach((p, i) => {
        const d = seen ? Math.min(1, Math.max(0, (since - i * 0.9) / 4.5)) : 0;
        if (d <= 0) return;
        x.setLineDash(d >= 1 ? [] : [d * 90, 200]);
        x.stroke(p);
      });
      x.restore();
      /* a slow, faint light across the tile: dims everything outside a band */
      x.globalCompositeOperation = 'destination-out';
      const b = ((t * 0.03) % 1.6) - 0.3, c = (v) => Math.max(0, Math.min(1, v));
      const g = x.createLinearGradient(0, 0, W, H * 0.4);
      g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(c(b - .16), 'rgba(0,0,0,.38)');
      g.addColorStop(c(b), 'rgba(0,0,0,0)');
      g.addColorStop(c(b + .16), 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,.38)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-over';
    }, { size: 9, k: 2 });
    if (art && !D.reduce) {
      new IntersectionObserver((es, io) => {
        if (es[0].isIntersecting && !seen && host.offsetParent !== null) { seen = 1; t0 = art.state.t || 0; io.disconnect(); art.redraw(); }
      }, { threshold: 0.5 }).observe(host);
    }
  });
})();

/* ---- actions v7 ---- */
/* Product v7: all six actions shown at once. Each tile traces the app's menu glyph in characters once, slowly, the
   first time its row comes into view; afterwards only a very slow, faint light passes over it. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="7"]');
  if (!root || !window.Z7) return;

  /* the glyph shapes, read from the app's own menu drawings */
  function shapes(key) {
    const t = document.createElement('template');
    t.innerHTML = window.Tacit?.svg ? Tacit.svg(key) : '';
    return [...t.content.querySelectorAll('path,circle,ellipse,rect,line,polyline')].map((n) => {
      const a = (k) => +n.getAttribute(k);
      if (n.tagName === 'path') return new Path2D(n.getAttribute('d'));
      const p = new Path2D();
      if (n.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      else if (n.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      else if (n.tagName === 'line') { p.moveTo(a('x1'), a('y1')); p.lineTo(a('x2'), a('y2')); }
      else if (n.tagName === 'polyline') { const q = n.getAttribute('points').trim().split(/[\s,]+/).map(Number); for (let i = 0; i < q.length; i += 2) i ? p.lineTo(q[i], q[i + 1]) : p.moveTo(q[i], q[i + 1]); }
      else p.rect(a('x'), a('y'), a('width'), a('height'));
      return p;
    });
  }

  root.querySelectorAll('.z7a-row').forEach((row) => {
    const host = row.querySelector('.z7a-media');
    const ps = shapes(row.dataset.g);
    let seen = Z7.reduce ? 1 : 0, t0 = Z7.reduce ? -1e9 : 0;
    const art = Z7.art(host, {
      section: 'actions', fps: 10, res: 0.5,
      size: (W) => (W > 180 ? 8 : 7),
      draw(S, t) {
        const x = S.sx, w = S.src.width, h = S.src.height;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, w, h);
        /* a very faint envelope tint behind the drawing */
        x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = Math.max(1, Math.min(w, h) / 260);
        const step = Math.min(w, h) / 14;
        x.beginPath();
        for (let k = -h; k < w + h; k += step) { x.moveTo(k, 0); x.lineTo(k + h * .6, h); }
        x.stroke();
        const s = Math.min(w, h) / 24 * 0.8;
        x.setTransform(s, 0, 0, s, (w - 24 * s) / 2, (h - 24 * s) / 2);
        x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2; x.strokeStyle = '#fff';
        const since = t - t0;
        ps.forEach((p, i) => {
          const d = seen ? Math.min(1, Math.max(0, (since - i * 0.9) / 4.5)) : 0;
          if (d <= 0) return;
          x.setLineDash(d >= 1 ? [] : [d * 90, 200]);
          x.stroke(p);
        });
        x.setLineDash([]);
        /* the passing light: dims the drawing outside a slow band */
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'destination-out';
        const b = ((t * 0.03) % 1.6) - 0.3;
        const g = x.createLinearGradient(0, 0, w, h);
        const c = (v) => Math.max(0, Math.min(1, v));
        g.addColorStop(0, 'rgba(0,0,0,.4)');
        g.addColorStop(c(b - .18), 'rgba(0,0,0,.4)');
        g.addColorStop(c(b), 'rgba(0,0,0,0)');
        g.addColorStop(c(b + .18), 'rgba(0,0,0,.4)');
        g.addColorStop(1, 'rgba(0,0,0,.4)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'source-over';
        return true;
      },
    });
    if (!Z7.reduce) {
      new IntersectionObserver((es, io) => {
        if (es[0].isIntersecting && !seen && host.offsetParent !== null) { seen = 1; t0 = art.t; io.disconnect(); art.draw(); }
      }, { threshold: 0.5 }).observe(host);
    }
  });
})();

/* ---- privacy v7 ---- */
/* Privacy v7: one quiet drawing in characters: the envelope tint, with one note sealed in the middle, its outline
   dashed like a private field (the only orange). Slow and sparse. */
(() => {
  const root = document.querySelector('#privacy > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const SEAL = '#%#x#%##x%###%#x';

  Z7.art(root.querySelector('[data-art="tint"]'), {
    section: 'privacy', res: 'cell', fps: 6,
    size: (W) => (W > 600 ? 13 : 11),
    draw(S, t) {
      const { cols: C, rows: R, ctx, m, col } = S;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
      const low = [], mid = [], seal = [], edge = [];
      const nw = Math.max(10, Math.round(C * 0.5)), nh = Math.max(4, Math.round(R * 0.34));
      const x0 = Math.floor((C - nw) / 2), y0 = Math.floor((R - nh) / 2), x1 = x0 + nw, y1 = y0 + nh;
      const step = Math.floor(t * 1.1);
      for (let r = 0; r < R; r++) {
        const wob = Math.round(1.4 * Math.sin(r * 0.35 + t * 0.22));
        for (let c = 0; c < C; c++) {
          const inX = c >= x0 && c < x1, inY = r >= y0 && r < y1;
          if (inX && inY) {
            const onEdge = r === y0 || r === y1 - 1 || c === x0 || c === x1 - 1;
            if (onEdge) { if ((c + r) % 3 !== 2) edge.push(c, r, r === y0 || r === y1 - 1 ? '-' : '|'); continue; }
            if (c > x0 + 1 && c < x1 - 2 && r > y0 && r < y1 - 1) seal.push(c, r, SEAL[(c + step + r * 5) % SEAL.length]);
            continue;
          }
          const a = ((c + wob + 2 * r) % 10 + 10) % 10 === 0, b = ((c - wob - 2 * r) % 10 + 10) % 10 === 0;
          if (!a && !b) continue;
          const dx = Math.abs(c / C - 0.5) * 2, dy = Math.abs(r / R - 0.5) * 2;
          (Math.max(dx, dy) < 0.75 ? mid : low).push(c, r, a && b ? 'X' : a ? '/' : '\\');
        }
      }
      Z7.paint(ctx, m, [[col.base, 0.14, low], [col.base, 0.26, mid], [col.dim, 0.6, seal], [col.sig, 0.7, edge]]);
    },
  });

})();

/* ---- assets v6 ---- */
/* Assets, direction 6: the four marks, drawn in characters, ride a rail across the top of the panel. Picking a tab
   slides its mark to the middle at full size; the others wait smaller at the sides. Only the visitor switches. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#assets > .v[data-v="6"]');
  if (!D || !root) return;
  const IDS = ['tac', 'teth', 'cbtc', 'cusd'];
  let pos = 0, goal = 0;
  const art = D.art(root.querySelector('.s6-art'), (x, W, H, t) => {
    pos += (goal - pos) * (art && art.reduce ? 1 : 0.06);
    const S = Math.min(H * 0.86, 300), step = Math.min(W * 0.3, S * 1.5);
    IDS.forEach((id, i) => {
      const c = D.icon(id, () => art && art.redraw());
      if (!c) return;
      const d = i - pos, ad = Math.abs(d);
      const s = S * (1 - Math.min(ad, 1.5) * 0.38) * (1 + 0.01 * Math.sin(t * 0.6 + i));
      const cx = W / 2 + d * step, cy = H / 2;
      if (cx + s / 2 < -10 || cx - s / 2 > W + 10) return;
      x.globalAlpha = Math.max(0.45, 1 - ad * 0.5);
      x.drawImage(c, cx - s / 2, cy - s / 2, s, s);
    });
    x.globalAlpha = 1;
  }, { size: 11, k: 2 });
  D.tabs(root.querySelector('.s6-seg'), [...root.querySelectorAll('.s6-p')], {
    area: root.querySelector('.s6-panel'),
    onpick: (i) => { goal = i; if (art) art.redraw(); },
  });
})();

/* ---- assets v7 ---- */
/* Assets v7: each coin's own mark struck in coloured characters, as the app strikes a mark across a field,
   with a slow, faint band of light passing over it now and then. */
(() => {
  const root = document.querySelector('#assets > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const R = Z7.RAMP;
  const ICON = { tac: 'tac.svg', teth: 'teth.svg', cbtc: 'cbtc.svg', cusd: 'cusd.svg' };
  root.querySelectorAll('.z7s-tile').forEach((tile, k) => {
    let im = null;
    Z7.img('assets/tokens/' + ICON[tile.dataset.asset]).then((i) => { im = i; a.draw(); });
    const a = Z7.art(tile.querySelector('.z7s-art'), {
      section: 'assets', res: 'cell', fps: 8,
      size: () => 10,
      draw(S, t) {
        const { cols: C, rows: Rw, ctx, m, sx } = S;
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
        if (!im) return;
        sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, C, Rw);
        const dW = Math.min(S.W, S.H) * 0.66, sxk = C / S.W, syk = Rw / S.H;
        sx.setTransform(sxk, 0, 0, syk, S.W / 2 * sxk, S.H / 2 * syk);
        sx.rotate(0.03 * Math.sin(t * 0.14 + k));
        sx.drawImage(im, -dW / 2, -dW / 2, dW, dW);
        const d = sx.getImageData(0, 0, C, Rw).data;
        const band = ((t * 0.045 + k * 0.27) % 1.5) - 0.25;
        const groups = new Map();
        for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) {
          const i = (r * C + c) * 4, al = d[i + 3] / 255;
          if (al < 0.1) continue;
          const pk = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
          let light = Math.max(0.18, pk / 255) * al;
          const pos = (c / C + r / Rw) / 2, hit = Math.max(0, 1 - Math.abs(pos - band) / 0.08);
          light = Math.min(1, light + hit * 0.2);
          const ch = R[Math.min(R.length - 1, Math.floor(light * R.length))];
          const grey = pk - lo < Math.max(14, pk * 0.14);
          const hue = grey ? S.col.ink : `rgb(${[d[i], d[i + 1], d[i + 2]].map((v) => Math.round((v / (pk || 1)) * 255)).join(',')})`;
          const lv = Math.min(5, Math.floor(light * 6));
          const key = hue + '|' + lv;
          if (!groups.has(key)) groups.set(key, [hue, 0.22 + lv * 0.1, []]);
          groups.get(key)[2].push(c, r, ch);
        }
        Z7.paint(ctx, m, [...groups.values()]);
      },
    });
  });
})();

/* ---- how v6 ---- */
/* How it works v6: the proof mark crosses only while this variant is on screen; a still frame for reduced motion. */
(() => {
  const root = document.querySelector('#how > .v[data-v="6"]');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  const sync = () => root.classList.toggle('h6-on', seen && !reduce && !root.hidden);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(root);
  document.addEventListener('tacit:show', sync);
})();

/* ---- how v7 ---- */
/* How it works v7: the proof mark crosses only while this variant is on screen; a still frame for reduced motion. */
(() => {
  const root = document.querySelector('#how > .v[data-v="7"]');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  const sync = () => root.classList.toggle('h7-on', seen && !reduce && !root.hidden);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(root);
  document.addEventListener('tacit:show', sync);
})();

/* ---- verify v6 ---- */
/* Verify v6: Copy puts the pool address on the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="6"]');
  if (!root) return;
  const copy = root.querySelector('[data-role="copy"]');
  const hex = root.querySelector('.a6v-hex').getAttribute('aria-label');
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy address'; }, 1600); }, () => {});
  });
})();

/* ---- verify v7 ---- */
/* Verify v7: the sheen on None runs only while the ledger is on screen; Copy puts the pool address on the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="7"]');
  if (!root) return;
  const hex = root.querySelector('.l7-hex').textContent.trim();
  const copy = root.querySelector('[data-role="copy"]');
  let seen = false, shown = true;
  const sync = () => root.classList.toggle('l7-on', seen && shown);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }).observe(root);
  } else { seen = true; sync(); }
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === 'verify') { shown = d.v == 7; sync(); }
  });
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
})();

/* ---- footer v6 ---- */
/* Footer, direction 6.
   The closing panel: the Tacit mark set in characters as a dial (the ring, a crown of fine ticks, the orange t);
   a soft light turns around it once every 18 seconds, like a key turning. Its own zone, never behind the words.
   Runs only while shown and on screen; one still frame under prefers-reduced-motion.
   Under the links, the wordmark huge in faint characters, cropped by the page's edge, still. */
(() => {
  const root = document.querySelector('#footer > .v[data-v="6"]');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prop = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const RAMP = '-~=+*x%#@';

  /* distance from p to a segment, in logo units (the logo is 32 units wide) */
  function seg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const h = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    const ex = px - ax - dx * h, ey = py - ay - dy * h;
    return Math.sqrt(ex * ex + ey * ey);
  }
  /* the t as a polyline: the stem, its curl (a quadratic sampled), and the bar */
  const STEM = [[17.5, 7], [13, 22.5]];
  for (let i = 1; i <= 8; i++) { const u = i / 8, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; STEM.push([a * 13 + b * 13 + c * 18, a * 22.5 + b * 25 + c * 24]); }
  function tee(x, y) {
    let d = seg(x, y, 10, 11, 21, 11) - 1.2;
    for (let i = 0; i < STEM.length - 1; i++) d = Math.min(d, seg(x, y, STEM[i][0], STEM[i][1], STEM[i + 1][0], STEM[i + 1][1]) - 1.4);
    return d;
  }
  const cover = (d, aa) => Math.max(0, Math.min(1, 0.5 - d / aa));

  function dial(host) {
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, m = null, cells = [], raf = 0, on = false, t = 0, last = 0, acc = 0, col = null;

    function colors() { col = { base: prop(host, '--ink-3', '#86878D'), ink: prop(host, '--ink', '#E4E4E1'), sig: prop(host, '--signal', '#F7931A') }; }
    function build() {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const size = W < 420 ? 10 : 11;
      const c = document.createElement('canvas').getContext('2d');
      c.font = FONT(size);
      m = { w: c.measureText('M').width || size * 0.6, h: Math.round(size * 1.32), size };
      const cols = Math.floor(W / m.w), rows = Math.floor(H / m.h);
      const ox = (W - cols * m.w) / 2, oy = (H - rows * m.h) / 2;
      const D = Math.min(W, H) * 0.96;            /* the dial's outer diameter in px */
      const s = D / 36;                            /* px per logo unit: ring r 13, marks out to r 17.4 */
      const cx = W / 2, cy = H / 2, aa = Math.max(m.w, m.h) / s * 0.9;
      cells = [];
      for (let r2 = 0; r2 < rows; r2++) for (let q = 0; q < cols; q++) {
        const px = ox + (q + 0.5) * m.w, py = oy + (r2 + 0.5) * m.h;
        const x = (px - cx) / s + 16, y = (py - cy) / s + 16;
        const dx = x - 16, dy = y - 16, rr = Math.sqrt(dx * dx + dy * dy), ang = Math.atan2(dy, dx);
        const kt = cover(tee(x, y), aa);
        if (kt > 0.25) { cells.push({ x: ox + q * m.w, y: oy + r2 * m.h, k: 2, v: kt, a: ang }); continue; }
        const kr = cover(Math.abs(rr - 13) - 0.95, aa);
        if (kr > 0.18) { cells.push({ x: ox + q * m.w, y: oy + r2 * m.h, k: 1, v: kr, a: ang }); continue; }
      }
      /* twelve marks outside the ring, like the hours of a dial, one cell each */
      for (let i = 0; i < 12; i++) {
        const ang = -Math.PI / 2 + i * Math.PI / 6, o = ((ang % Math.PI) + Math.PI) % Math.PI;
        const ch = o < Math.PI / 8 || o > Math.PI * 7 / 8 ? '-' : o < Math.PI * 3 / 8 ? '\\' : o < Math.PI * 5 / 8 ? '|' : '/';
        const seen = new Set();
        for (const rr of [16.5]) {
          const q = Math.floor((cx + Math.cos(ang) * rr * s - ox) / m.w), r2 = Math.floor((cy + Math.sin(ang) * rr * s - oy) / m.h);
          if (q < 0 || r2 < 0 || q >= cols || r2 >= rows || seen.has(q + ',' + r2)) continue;
          seen.add(q + ',' + r2);
          cells.push({ x: ox + q * m.w, y: oy + r2 * m.h, k: 0, v: i % 3 === 0 ? 0.85 : 0.6, a: ang, ch });
        }
      }
      return true;
    }
    function frame() {
      if (!W) return;
      if (!col) colors();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = FONT(m.size);
      ctx.textBaseline = 'top';
      const lit = reduce ? -2.3 : -Math.PI / 2 + t * (Math.PI * 2 / 18);
      const B = [[], [], [], [], [], []];                /* buckets: base low/mid/high, ink, t soft, t full */
      for (const c of cells) {
        let d = Math.abs(c.a - lit) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d;
        const light = Math.exp(-(d * d) / 0.5);
        if (c.k === 2) { B[c.v > 0.7 ? 5 : 4].push(c.x, c.y, c.v > 0.7 ? 'x' : '+'); continue; }
        const v = c.v * (c.k === 1 ? 0.42 + 0.58 * light : 0.3 + 0.7 * light);
        const ch = c.ch || RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.round(v * (RAMP.length - 1))))];
        B[light > 0.72 && c.k === 1 ? 3 : v < 0.38 ? 0 : v < 0.6 ? 1 : 2].push(c.x, c.y, ch);
      }
      const spec = [[col.base, 0.32], [col.base, 0.55], [col.base, 0.85], [col.ink, 0.8], [col.sig, 0.45], [col.sig, 0.9]];
      B.forEach((arr, i) => {
        if (!arr.length) return;
        ctx.fillStyle = spec[i][0]; ctx.globalAlpha = spec[i][1];
        for (let j = 0; j < arr.length; j += 3) ctx.fillText(arr[j + 2], arr[j], arr[j + 1]);
      });
      ctx.globalAlpha = 1;
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; acc += dt;
      if (acc < 1 / 20) return;
      t += acc; acc = 0; frame();
    }
    const visible = () => on && host.offsetParent !== null && !document.hidden;
    function start() {
      if (raf || !visible()) return;
      if (!W && !build()) return;
      frame();
      if (!reduce) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && build()) frame(); }).observe(host);
    new IntersectionObserver((es) => { on = es[0].isIntersecting; on ? start() : stop(); }, { rootMargin: '60px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { colors(); if (build()) frame(); start(); } }); });
    document.addEventListener('tacit:theme', () => { colors(); frame(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (host.offsetParent !== null && build()) frame(); });
  }
  dial(root.querySelector('.f6-dial'));

  /* the wordmark, still: drawn once per size and turned into faint characters */
  const D = window.TacitD6;
  if (D) D.art(root.querySelector('.f6-word'), (x, W, H) => {
    const set = (f) => { x.font = `700 ${f}px "Schibsted Grotesk", sans-serif`; return x.measureText('tacit').width; };
    if ('letterSpacing' in x) x.letterSpacing = '-0.04em';
    x.textBaseline = 'alphabetic';
    let fs = 100; const w = set(fs) ; fs = fs * (W * 0.92) / w; const w2 = set(fs);
    x.fillStyle = 'rgba(240,240,237,.32)';
    x.fillText('tacit', (W - w2) / 2, H * 0.1 + fs * 0.74);
  }, { size: 11, k: 2, still: true });
})();

/* ---- footer v7 ---- */
/* Footer, direction 7.
   The banner's right side: the Tacit mark in characters, a soft band of light crossing it slowly from upper left,
   then resting before the next pass. Runs only while shown and on screen; one still frame under reduced motion. */
(() => {
  const root = document.querySelector('#footer > .v[data-v="7"]');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prop = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const RAMP = '-~=+*x%#@';

  /* distance from p to a segment, in logo units (the logo is 32 units wide) */
  function seg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const h = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    const ex = px - ax - dx * h, ey = py - ay - dy * h;
    return Math.sqrt(ex * ex + ey * ey);
  }
  /* the t as a polyline: the stem, its curl (a quadratic sampled), and the bar */
  const STEM = [[17.5, 7], [13, 22.5]];
  for (let i = 1; i <= 8; i++) { const u = i / 8, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; STEM.push([a * 13 + b * 13 + c * 18, a * 22.5 + b * 25 + c * 24]); }
  function tee(x, y) {
    let d = seg(x, y, 10, 11, 21, 11) - 1.2;
    for (let i = 0; i < STEM.length - 1; i++) d = Math.min(d, seg(x, y, STEM[i][0], STEM[i][1], STEM[i + 1][0], STEM[i + 1][1]) - 1.4);
    return d;
  }
  const cover = (d, aa) => Math.max(0, Math.min(1, 0.5 - d / aa));

  function dial(host) {
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, m = null, cells = [], raf = 0, on = false, t = 0, last = 0, acc = 0, col = null;

    function colors() { col = { base: prop(host, '--ink-3', '#86878D'), ink: prop(host, '--ink', '#E4E4E1'), sig: prop(host, '--signal', '#F7931A') }; }
    function build() {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const size = W < 420 ? 10 : 11;
      const c = document.createElement('canvas').getContext('2d');
      c.font = FONT(size);
      m = { w: c.measureText('M').width || size * 0.6, h: Math.round(size * 1.32), size };
      const cols = Math.floor(W / m.w), rows = Math.floor(H / m.h);
      const ox = (W - cols * m.w) / 2, oy = (H - rows * m.h) / 2;
      const s = Math.min(W, H) * 0.8 / 28;        /* px per logo unit: the ring (r 13) fills 80% of the short side */
      const cx = W / 2, cy = H / 2, aa = Math.max(m.w, m.h) / s * 0.9;
      cells = [];
      for (let r2 = 0; r2 < rows; r2++) for (let q = 0; q < cols; q++) {
        const px = ox + (q + 0.5) * m.w, py = oy + (r2 + 0.5) * m.h;
        const x = (px - cx) / s + 16, y = (py - cy) / s + 16;
        const dx = x - 16, dy = y - 16, rr = Math.sqrt(dx * dx + dy * dy), ang = Math.atan2(dy, dx);
        const kt = cover(tee(x, y), aa);
        if (kt > 0.25) { cells.push({ x: ox + q * m.w, y: oy + r2 * m.h, k: 2, v: kt, a: dx * 0.8 + dy * 0.6 }); continue; }
        const kr = cover(Math.abs(rr - 13) - 0.95, aa);
        if (kr > 0.18) { cells.push({ x: ox + q * m.w, y: oy + r2 * m.h, k: 1, v: kr, a: dx * 0.8 + dy * 0.6 }); continue; }
      }
      return true;
    }
    function frame() {
      if (!W) return;
      if (!col) colors();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = FONT(m.size);
      ctx.textBaseline = 'top';
      const lit = reduce ? -6 : -30 + ((t * 2.4 + 18) % 60);   /* a band crossing every 25 s, with a rest between passes */
      const B = [[], [], [], [], [], []];                /* buckets: base low/mid/high, ink, t soft, t full */
      for (const c of cells) {
        const d = c.a - lit, light = Math.exp(-(d * d) / 22);
        if (c.k === 2) { B[c.v > 0.7 ? 5 : 4].push(c.x, c.y, c.v > 0.7 ? 'x' : '+'); continue; }
        const v = c.v * (0.42 + 0.58 * light);
        const ch = RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.round(v * (RAMP.length - 1))))];
        B[light > 0.72 && c.k === 1 ? 3 : v < 0.38 ? 0 : v < 0.6 ? 1 : 2].push(c.x, c.y, ch);
      }
      const spec = [[col.base, 0.32], [col.base, 0.55], [col.base, 0.85], [col.ink, 0.8], [col.sig, 0.45], [col.sig, 0.9]];
      B.forEach((arr, i) => {
        if (!arr.length) return;
        ctx.fillStyle = spec[i][0]; ctx.globalAlpha = spec[i][1];
        for (let j = 0; j < arr.length; j += 3) ctx.fillText(arr[j + 2], arr[j], arr[j + 1]);
      });
      ctx.globalAlpha = 1;
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; acc += dt;
      if (acc < 1 / 20) return;
      t += acc; acc = 0; frame();
    }
    const visible = () => on && host.offsetParent !== null && !document.hidden;
    function start() {
      if (raf || !visible()) return;
      if (!W && !build()) return;
      frame();
      if (!reduce) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && build()) frame(); }).observe(host);
    new IntersectionObserver((es) => { on = es[0].isIntersecting; on ? start() : stop(); }, { rootMargin: '60px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { colors(); if (build()) frame(); start(); } }); });
    document.addEventListener('tacit:theme', () => { colors(); frame(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (host.offsetParent !== null && build()) frame(); });
  }
  dial(root.querySelector('.z7f-art'));
})();
