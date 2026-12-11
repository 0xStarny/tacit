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
/* Product, direction 6: a strip of actions along the top of one panel, the picked one below it: what it does on the
   left, one of the app's fields on the right. Only the visitor switches tabs. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#actions > .v[data-v="6"]');
  if (!D || !root) return;
  D.tabs(root.querySelector('.a6-tabs'), [...root.querySelectorAll('.a6-p')], { area: root.querySelector('.a6-panel') });
})();

/* ---- actions v7 ---- */
/* Product v7: the slider (tabs, swipe, arrow keys; it only moves when the visitor picks) and each action's drawing:
   the app's menu glyph traced in characters, then a slow, faint light passing over it. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const track = root.querySelector('.z7a-track');
  const slides = [...root.querySelectorAll('.z7a-slide')];
  const tabs = [...root.querySelectorAll('.z7a-tabs a')];
  let at = 0;
  const arts = [];

  function go(i) {
    at = (i + slides.length) % slides.length;
    track.style.transform = `translateX(calc(${-at} * (100% + 16px)))`;
    slides.forEach((s, k) => { s.classList.toggle('on', k === at); s.inert = k !== at; });
    tabs.forEach((a, k) => { k === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === at)); });
    const a = arts[at]; if (a) { a.t = 0; a.draw(); }
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); go(k); }));
  root.querySelector('.z7a-tabs').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1)); tabs[at].focus(); }
  });
  let x0 = null;
  track.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  track.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1)); });

  /* the glyph shapes, read from the app's own menu drawings */
  function shapes(key) {
    const t = document.createElement('template');
    t.innerHTML = window.Tacit?.svg ? Tacit.svg(key) : '';
    return [...t.content.querySelectorAll('path,circle,ellipse,rect')].map((n) => {
      const a = (k) => +n.getAttribute(k);
      if (n.tagName === 'path') return new Path2D(n.getAttribute('d'));
      const p = new Path2D();
      if (n.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      else if (n.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      else p.rect(a('x'), a('y'), a('width'), a('height'));
      return p;
    });
  }

  slides.forEach((slide) => {
    const host = slide.querySelector('.z7a-media');
    const ps = shapes(slide.dataset.g);
    arts.push(Z7.art(host, {
      section: 'actions', fps: 12, res: 0.5,
      size: (W) => (W > 160 ? 8 : 7),
      draw(S, t) {
        const x = S.sx, w = S.src.width, h = S.src.height;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, w, h);
        /* a very faint envelope tint behind the drawing */
        x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = Math.max(1, w / 260);
        const step = w / 14;
        x.beginPath();
        for (let k = -h; k < w + h; k += step) { x.moveTo(k, 0); x.lineTo(k + h * .6, h); }
        x.stroke();
        const s = Math.min(w, h) / 24 * 0.86;
        x.setTransform(s, 0, 0, s, (w - 24 * s) / 2, (h - 24 * s) / 2);
        x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2;
        ps.forEach((p, i) => {
          const draw = Z7.reduce ? 1 : Math.min(1, Math.max(0, (t - i * 0.7) / 3.2));
          x.setLineDash(draw >= 1 ? [] : [draw * 90, 200]);
          x.strokeStyle = i === ps.length - 1 ? '#F7931A' : '#fff';
          x.stroke(p);
        });
        x.setLineDash([]);
        /* the passing light: dims the drawing outside a slow band */
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'destination-out';
        const b = ((t * 0.05) % 1.6) - 0.3;
        const g = x.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, 'rgba(0,0,0,.45)');
        g.addColorStop(Math.max(0, Math.min(1, b - .15)), 'rgba(0,0,0,.45)');
        g.addColorStop(Math.max(0, Math.min(1, b)), 'rgba(0,0,0,0)');
        g.addColorStop(Math.max(0, Math.min(1, b + .15)), 'rgba(0,0,0,.45)');
        g.addColorStop(1, 'rgba(0,0,0,.45)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'source-over';
        return true;
      },
    }));
  });
  go(0);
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
/* How it works, direction 6: two rings, Bitcoin and Ethereum, drawn in quiet grey characters with their marks inside.
   One orange note, the only orange, runs a figure of eight through both; picking a step sends it there slowly. No
   autoplay: the visitor steps. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#how > .v[data-v="6"]');
  if (!D || !root) return;
  const TAU = Math.PI * 2;
  let u = 0.25, goal = 0.25;          /* where the note is on its loop, 0..1, and where it heads */
  const trail = [];
  /* the loop: a lemniscate; u = 0 and 0.5 at the middle crossing, 0.25 at the far left (Bitcoin), 0.75 far right (Ethereum) */
  const at = (u, cx, cy, a) => { const s = u * TAU + Math.PI / 2, d = 1 + Math.sin(s) ** 2; return [cx + (a * Math.cos(s)) / d, cy + (a * Math.sin(s) * Math.cos(s)) / d]; };
  const art = D.art(root.querySelector('.w6-art'), (x, W, H) => {
    const a = Math.min(W * 0.48, H * 1.05), cx = W / 2, cy = H / 2, r = a * 0.38;
    const L = [cx - a * 0.54, cy], R = [cx + a * 0.54, cy];
    /* chains, thin and dim */
    x.lineWidth = Math.max(5, r * 0.05); x.strokeStyle = 'rgba(237,237,234,.75)';
    for (const [px, py] of [L, R]) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.stroke(); }
    const b = D.icon('btc', () => art && art.redraw()), e = D.icon('eth', () => art && art.redraw());
    const m = r * 0.9;
    x.save(); x.filter = 'grayscale(1)'; x.globalAlpha = 0.6;
    if (b) x.drawImage(b, L[0] - m / 2, L[1] - m / 2, m, m);
    if (e) x.drawImage(e, R[0] - m / 2, R[1] - m / 2, m, m);
    x.restore();
    /* the way */
    x.strokeStyle = 'rgba(235,235,232,.22)'; x.lineWidth = 2;
    x.beginPath();
    for (let i = 0; i <= 200; i++) { const p = at(i / 200, cx, cy, a); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }
    x.stroke();
    /* the note: eases toward its goal at half the old pace, then rests there */
    let d = (goal - u + 1) % 1; if (d > 0.98) d = 0;      /* always forward along the loop */
    u = (u + (art && art.reduce ? d : d * 0.03)) % 1;
    if (d < 0.002) u = goal;
    trail.unshift(at(u, cx, cy, a)); if (trail.length > 8) trail.pop();
    trail.forEach((p, i) => { x.fillStyle = `rgba(247,147,26,${1 - i / 8})`; x.beginPath(); x.arc(p[0], p[1], Math.max(4, r * 0.09) * (1 - i / 16), 0, TAU); x.fill(); });
  }, { size: 12, k: 2 });
  /* steps map to quarters: on Bitcoin (left lobe), the crossing, on Ethereum (right lobe), the crossing back */
  const Q = [0.25, 0.5, 0.75, 0.0];
  D.tabs(root.querySelector('.w6-steps'), [...root.querySelectorAll('.w6-p')], {
    area: root.querySelector('.w6-panel'),
    onpick: (i) => { goal = Q[i]; if (art) art.redraw(); },
  });
})();

/* ---- how v7 ---- */
/* How it works v7: one quiet scene in characters. Bitcoin's blocks on the left, the pool's ring on the right, the proof
   paths between them; the orange note (the only orange) sits where the step the visitor picked puts it. No autoplay:
   the tabs move it, slowly. */
(() => {
  const root = document.querySelector('#how > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const tabs = [...root.querySelectorAll('.z7w-steps .box-tabs a')];
  const say = root.querySelector('.z7w-say');
  const SAY = [
    'Your note sits on Bitcoin with its amount sealed.',
    'A zero-knowledge proof carries it to Ethereum.',
    'You swap, borrow, farm or pay, without gas.',
    'A proof of the pool brings it home to Bitcoin.',
  ];
  const GO = 3.5;                    /* seconds the note takes to cross */
  let step = 0, since = 0, lastT = -1;
  function set(k) {
    step = (k + 4) % 4; since = 0;
    tabs.forEach((a, i) => { const on = i === step; on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(on)); });
    say.textContent = SAY[step];
    if (Z7.reduce) art.draw();
  }
  tabs.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); set(i); }));
  root.querySelector('.z7w-steps .box-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); set(step + (e.key === 'ArrowRight' ? 1 : -1)); tabs[step].focus();
  });
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

  const art = Z7.art(root.querySelector('.z7w-scene'), {
    section: 'how', res: 0.5, fps: 20,
    size: (W) => (W > 900 ? 12 : W > 500 ? 10 : 9),
    draw(S, t) {
      const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      since += dt;
      const x = S.sx, w = S.src.width, h = S.src.height, u = Math.min(w / 16, h / 8);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const tt = Z7.reduce ? 0 : t, f = Z7.reduce ? 1 : ease(since / GO);

      /* Bitcoin: a short strip of blocks, still */
      const bs = u * 1.05, gap = u * 0.42, by = h * 0.5 - bs / 2;
      const X0 = w * 0.38 - bs - gap * 0.5;
      for (let k = 0; k < 4; k++) {
        const bx = X0 - k * (bs + gap);
        x.globalAlpha = 1 - k * 0.22;
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = u * 0.08; x.strokeRect(bx, by, bs, bs);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = u * 0.06;
        x.beginPath(); x.moveTo(bx + bs, h * 0.5); x.lineTo(bx + bs + gap, h * 0.5); x.stroke();
      }
      x.globalAlpha = 1;

      /* Ethereum: the pool's ring, a few other notes turning slowly inside */
      const cx = w * 0.72, cy = h * 0.5, rr = h * 0.3;
      x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = u * 0.1; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6 + tt * 0.05 * (k % 2 ? 1 : -1), d = rr * (0.3 + 0.14 * (k % 3));
        x.fillStyle = 'rgba(255,255,255,.4)'; const s = u * 0.28;
        x.fillRect(cx + Math.cos(a) * d - s / 2, cy + Math.sin(a) * d - s / 2, s, s);
      }

      /* the two proof paths, the one in use a little brighter */
      const A = [w * 0.38, h * 0.5], B = [cx - rr, cy];
      const up = (k) => [A[0] + (B[0] - A[0]) * k, h * 0.5 - Math.sin(Math.PI * k) * h * 0.24];
      const dn = (k) => [B[0] + (A[0] - B[0]) * k, h * 0.5 + Math.sin(Math.PI * k) * h * 0.24];
      const path = (fn, lit) => { x.strokeStyle = lit ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)'; x.lineWidth = u * 0.06; x.setLineDash([u * 0.4, u * 0.45]); x.beginPath(); for (let k = 0; k <= 40; k++) { const q = fn(k / 40); k ? x.lineTo(...q) : x.moveTo(...q); } x.stroke(); x.setLineDash([]); };
      path(up, step === 1); path(dn, step === 3);

      /* the note */
      const lastBlock = [X0 + bs / 2, h * 0.5];
      let n;
      if (step === 0) n = lastBlock;
      else if (step === 1) n = up(f);
      else if (step === 2) { const a = Math.PI + tt * 0.12; n = [cx + Math.cos(a) * rr * 0.55, cy + Math.sin(a) * rr * 0.55]; }
      else n = f >= 1 ? lastBlock : dn(f);
      const ns = u * 0.45;
      x.fillStyle = '#F7931A'; x.fillRect(n[0] - ns / 2, n[1] - ns / 2, ns, ns);
      return true;
    },
  });
  set(0);
})();

/* ---- verify v6 ---- */
/* Verify v6: the contract switch picks a contract; the address, the Etherscan link and the three rows follow. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="6"]');
  if (!root) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const btns = [...root.querySelectorAll('.c6-seg button')];
  const kind = $('kind'), hex = $('hex'), scan = $('scan'), rows = $('rows'), copy = $('copy');
  const C = [
    { kind: 'ConfidentialPool', hex: '0x000000000Ed1eabD231Be41d93b719056F7febFC', scan: 'address',
      rows: [['Proxy', 'None'], ['Upgrade path', 'None'], ['Admin key', 'None']] },
    { kind: 'TAC ERC-20', hex: '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279', scan: 'token',
      rows: [['Supply', '21,000,000, fixed'], ['Minted by', 'The pool only'], ['Sale or VC', 'None']] },
    { kind: 'EVM pool', hex: '0x000000c2A20657CE25f2Ba99737933D031AFBEE9', scan: 'address',
      rows: [['Live on', 'Ethereum, Base, Robinhood Chain'], ['Address', 'Same on each chain'], ['Key ceremony', '176 contributions']] },
  ];
  let at = 0;
  function show(i) {
    at = i;
    const c = C[i];
    btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    kind.textContent = c.kind; hex.textContent = c.hex;
    scan.href = `https://etherscan.io/${c.scan}/${c.hex}`;
    rows.innerHTML = c.rows.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('');
    copy.textContent = 'Copy';
  }
  btns.forEach((b, k) => b.addEventListener('click', () => show(k)));
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(C[at].hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
  show(0);
})();

/* ---- verify v7 ---- */
/* Verify v7: the code window's contract tabs pick a contract; the address, the Etherscan link and the three lines follow. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="7"]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('.z7v-head .box-tabs a')];
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const hex = $('hex'), scan = $('scan'), file = $('file').querySelector('code'), copy = $('copy');
  const C = [
    { hex: '0x000000000Ed1eabD231Be41d93b719056F7febFC', scan: 'address', rows: [['proxy', 'none'], ['upgrade path', 'none'], ['admin key', 'none']] },
    { hex: '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279', scan: 'token', rows: [['supply', '21,000,000, fixed'], ['minted by', 'the pool only'], ['sale or VC', 'none']] },
    { hex: '0x000000c2A20657CE25f2Ba99737933D031AFBEE9', scan: 'address', rows: [['live on', 'Ethereum, Base, Robinhood Chain'], ['address', 'same on each chain'], ['key ceremony', '176 contributions']] },
  ];
  const pad = Math.max(...C.flatMap((c) => c.rows.map((r) => r[0].length))) + 3;
  let at = 0;
  function show(i) {
    at = i;
    const c = C[i];
    tabs.forEach((a, k) => { k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === i)); });
    hex.textContent = c.hex;
    scan.href = `https://etherscan.io/${c.scan}/${c.hex}`;
    file.innerHTML = c.rows.map(([k, v]) => `<b>${k}</b>${' '.repeat(pad - k.length)}${v}`).join('\n');
    copy.textContent = 'Copy';
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); show(k); }));
  root.querySelector('.z7v-head .box-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); show((at + (e.key === 'ArrowRight' ? 1 : -1) + C.length) % C.length); tabs[at].focus();
  });
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(C[at].hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
  show(0);
})();

/* ---- build v7 ---- */
/* Build v7: each paper drawn as a sheet of characters (a title block, then lines of text as glyph runs, no words),
   a still frame, dim until the pointer brightens it. No orange here: the section stays quiet. */
(() => {
  const root = document.querySelector('#build > .v[data-v="7"]');
  if (!root || !window.Z7) return;

  root.querySelectorAll('.z7b-paper').forEach((paper) => {
    const seed = +paper.dataset.seed || 1;
    let hot = false;
    const rnd = (n) => { const x = Math.sin(seed * 97.13 + n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const a = Z7.art(paper.querySelector('.z7b-sheet'), {
      section: 'build', res: 'cell', still: true,
      size: (W) => (W > 260 ? 10 : 9),
      draw(S) {
        const { cols: C, rows: R, ctx, m, col } = S;
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
        const edge = [], head = [], text = [], mark = [];
        const x0 = 2, x1 = C - 3, y0 = 1, y1 = R - 2;
        for (let c = x0; c <= x1; c++) { edge.push(c, y0, c === x0 || c === x1 ? '+' : '-'); edge.push(c, y1, c === x0 || c === x1 ? '+' : '-'); }
        for (let r = y0 + 1; r < y1; r++) { edge.push(x0, r, '|'); edge.push(x1, r, '|'); }
        const L = x0 + 3, Rr = x1 - 3;
        /* the ring and t, small, top left */
        const ring = ['/-\\', '|t|', '\\-/'];
        ring.forEach((s, r) => [...s].forEach((ch, c) => (ch === 't' ? mark : edge).push(L + c, y0 + 2 + r, ch)));
        let r = y0 + 7;
        const tw = Math.floor((Rr - L) * (0.55 + rnd(1) * 0.3));
        for (let c = L; c < L + tw; c++) head.push(c, r, '#');
        r += 1;
        const tw2 = Math.floor(tw * (0.4 + rnd(2) * 0.4));
        for (let c = L; c < L + tw2; c++) head.push(c, r, '#');
        r += 3;
        let n = 3;
        while (r < y1 - 1) {
          const para = 3 + Math.floor(rnd(n++) * 4);
          for (let k = 0; k < para && r < y1 - 1; k++, r++) {
            const end = k === para - 1 ? L + Math.floor((Rr - L) * (0.3 + rnd(n++) * 0.5)) : Rr;
            let c = L;
            while (c < end) {
              const wl = 2 + Math.floor(rnd(n++) * 7);
              for (let q = 0; q < wl && c < end; q++, c++) text.push(c, r, rnd(n + q) > 0.7 ? '=' : '~');
              c++;
            }
          }
          r += 1;
        }
        Z7.paint(ctx, m, [[col.base, hot ? 0.6 : 0.3, edge], [col.ink, hot ? 0.9 : 0.5, head], [col.base, hot ? 0.7 : 0.3, text], [col.ink, hot ? 0.9 : 0.5, mark]]);
      },
    });
    paper.addEventListener('pointerenter', () => { hot = true; a.draw(); });
    paper.addEventListener('pointerleave', () => { hot = false; a.draw(); });
  });
})();

/* ---- footer v6 ---- */
/* Footer, direction 6: under the links, the wordmark set huge in characters and cropped by the page's edge; a faint band
   of light crosses it slowly. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#footer > .v[data-v="6"]');
  if (!D || !root) return;
  D.art(root.querySelector('.f6-word'), (x, W, H, t) => {
    let fs = Math.min(W * 0.4, H * 1.3);
    x.font = `700 ${fs}px "Schibsted Grotesk", sans-serif`;
    x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) x.letterSpacing = '-0.03em';
    const word = 'tacit';
    let w = x.measureText(word).width;
    if (w > W * 0.96) { fs *= (W * 0.96) / w; x.font = `700 ${fs}px "Schibsted Grotesk", sans-serif`; w = x.measureText(word).width; }
    const y = H + fs * 0.08, x0 = (W - w) / 2;
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(240,240,237,.8)'); g.addColorStop(1, 'rgba(240,240,237,.35)');
    x.fillStyle = g;
    x.fillText(word, x0, y);
    /* a band of light crosses the letters slowly, so the glyphs shift density as it passes */
    x.globalCompositeOperation = 'source-atop';
    const bx = ((t * 24) % (W + 600)) - 300;
    const l = x.createLinearGradient(bx - 220, 0, bx + 220, 0);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.25)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = l; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
  }, { size: 11, k: 2 });
})();
