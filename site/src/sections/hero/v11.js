/* Hero v11: one field of characters under the words, edge to edge. Faint contour lines drift across it; the Bitcoin
   mark sits on the left and the Ethereum mark on the right, both drawn in grey glyphs from the protocol's own icons;
   one sealed note (the only orange) leaves one mark, drifts along a low arc and settles into the other, which answers
   with a brief, quiet brightening. Then it goes back. About 15 seconds a crossing.
   Runs only while v11 is the shown hero and on screen; a still frame for reduced motion; pixel ratio capped at 2. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="11"]');
  if (!root) return;
  const host = root.querySelector('.h11-art');
  const cv = host.querySelector('canvas');
  const x = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const SEAL = '#%x#%##x%#';
  const RAMP = '-=+x%#';
  const ORANGE = '247,147,26';
  const TRAVEL = 11, REST = 4;

  /* the protocol's icons (assets/tokens/btc.svg, eth.svg), on their 32 grid, without the coloured disc */
  const B_PATH = new Path2D('M12.4 9.6h5.1a3 3 0 0 1 0 6H12.4zM12.4 15.6h6.1a3.4 3.4 0 0 1 0 6.8h-6.1zM12.4 9.6v12.8M14.6 7.4v2.2M17.4 7.4v2.2M14.6 22.4v2.2M17.4 22.4v2.2');
  const E_TOP = new Path2D('M16 5.8l-6.3 10.3 6.3 3.7 6.3-3.7z');
  const E_BOT = new Path2D('M16 21.2l-6.3-3.7L16 26.3l6.3-8.8z');

  let ink = '228,228,225';
  const colours = () => { ink = (getComputedStyle(root).color.match(/\d+(\.\d+)?/g) || []).slice(0, 3).join(',') || ink; };

  let W = 0, H = 0, dpr = 1, size = 13, cw = 8, ch = 17, cols = 0, rows = 0, phone = false;
  let cov = null, marks = [], arc = null;
  function layout() {
    const r = host.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.max(1, W * dpr); cv.height = Math.max(1, H * dpr);
    phone = innerWidth <= 760;
    size = W > 1700 ? 15 : W > 900 ? 13 : 11;
    x.font = FONT(size);
    cw = x.measureText('M').width || size * 0.6; ch = Math.round(size * 1.32);
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
    if (!W || !H) return;

    /* the two marks: side by side on a wide band; on a phone, Bitcoin high on the left and Ethereum low on the right */
    if (phone) {
      const R = Math.min(W * 0.19, H * 0.16);
      marks = [{ x: W * 0.3, y: H * 0.27, R, kind: 'btc' }, { x: W * 0.7, y: H * 0.7, R, kind: 'eth' }];
      arc = { x0: marks[0].x, y0: marks[0].y, x1: marks[1].x, y1: marks[1].y, cx: W * 0.86, cy: H * 0.2 };
    } else {
      const R = Math.min(H * 0.33, W * 0.11), cy = H * 0.55;
      marks = [{ x: W * 0.2, y: cy, R, kind: 'btc' }, { x: W * 0.8, y: cy, R, kind: 'eth' }];
      arc = { x0: marks[0].x, y0: cy, x1: marks[1].x, y1: cy, cx: W / 2, cy: Math.max(H * 0.02, cy - R * 2.1) };
    }
    /* rasterise the marks at two samples per cell and keep each cell's coverage */
    const S = 2, oc = document.createElement('canvas');
    oc.width = cols * S; oc.height = rows * S;
    const o = oc.getContext('2d', { willReadFrequently: true });
    o.setTransform(S / cw, 0, 0, S / ch, 0, 0);
    o.strokeStyle = '#fff'; o.fillStyle = '#fff'; o.lineCap = 'round'; o.lineJoin = 'round';
    for (const m of marks) {
      const k = m.R / 16;
      o.save(); o.translate(m.x - 16 * k, m.y - 16 * k); o.scale(k, k);
      o.lineWidth = Math.max(1.2, ch * 1.1 / k); o.globalAlpha = 0.55;
      o.beginPath(); o.arc(16, 16, 15, 0, Math.PI * 2); o.stroke();
      o.globalAlpha = 1;
      if (m.kind === 'btc') { o.lineWidth = 2.6; o.stroke(B_PATH); }
      else { o.fill(E_TOP); o.globalAlpha = 0.7; o.fill(E_BOT); o.globalAlpha = 1; }
      o.restore();
    }
    const d = o.getImageData(0, 0, oc.width, oc.height).data;
    cov = new Float32Array(cols * rows);
    for (let r0 = 0; r0 < rows; r0++) for (let c0 = 0; c0 < cols; c0++) {
      let a = 0;
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) a += d[((r0 * S + yy) * oc.width + c0 * S + xx) * 4 + 3];
      cov[r0 * cols + c0] = a / (S * S * 255);
    }
  }

  const at = (u) => {
    const a = arc, v = 1 - u;
    return { x: v * v * a.x0 + 2 * v * u * a.cx + u * u * a.x1, y: v * v * a.y0 + 2 * v * u * a.cy + u * u * a.y1 };
  };
  const bins = Array.from({ length: 8 }, () => []);

  function draw(t) {
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    if (!W || !H || !cov) return;
    x.font = FONT(size); x.textBaseline = 'middle'; x.textAlign = 'center';

    /* where the note is: a crossing, a rest, then back the other way */
    const leg = TRAVEL + REST, n = Math.floor(t / leg), lt = t - n * leg;
    const dir = n % 2 === 0 ? 1 : -1;
    const u0 = Math.min(1, lt / TRAVEL), e = ease(u0);
    const u = dir > 0 ? e : 1 - e;
    const moving = lt < TRAVEL;
    const show = moving ? smooth(0, 0.07, u0) * (1 - smooth(0.9, 1, u0)) : 0;
    /* the mark that just took the note brightens a little, then settles */
    const since = moving ? (lt + REST) : lt - TRAVEL;
    const pulse = (moving && n === 0) ? 0 : Math.exp(-since / 1.1) * 0.9;
    const target = moving ? (dir > 0 ? 0 : 1) : (dir > 0 ? 1 : 0);

    for (const b of bins) b.length = 0;
    const markA = (i) => (i === target ? pulse : 0);
    for (let r = 0; r < rows; r++) {
      const py = (r + 0.5) * ch, y = py / H;
      const fy = smooth(0, phone ? 0.16 : 0.22, y) * (1 - smooth(0.9, 1, y));
      for (let c = 0; c < cols; c++) {
        const px = (c + 0.5) * cw;
        const k = cov[r * cols + c];
        if (k > 0.08) {
          const which = Math.hypot(px - marks[0].x, py - marks[0].y) < Math.hypot(px - marks[1].x, py - marks[1].y) ? 0 : 1;
          const lv = Math.min(RAMP.length - 1, Math.floor(k * RAMP.length));
          const a = 0.22 + 0.42 * k + 0.3 * markA(which) * k;
          bins[Math.min(7, 2 + Math.round(a * 6))].push(px, py, RAMP[lv]);
          continue;
        }
        if (fy < 0.02) continue;
        /* the contours: thin crests of a slow, wide wave */
        const f = Math.sin(py * 0.05 + 1.9 * Math.sin(px * 0.0026 + t * 0.035) + 1.1 * Math.sin(px * 0.0009 - py * 0.004 + t * 0.022));
        if (f < 0.9) continue;
        const v = (f - 0.9) / 0.1 * fy;
        bins[v > 0.6 ? 1 : 0].push(px, py, v > 0.6 ? '~' : '-');
      }
    }
    const alpha = [0.06, 0.1, 0.22, 0.3, 0.38, 0.48, 0.58, 0.7];
    bins.forEach((arr, l) => {
      if (!arr.length) return;
      x.fillStyle = `rgba(${ink},${alpha[l]})`;
      for (let i = 0; i < arr.length; i += 3) x.fillText(arr[i + 2], arr[i], arr[i + 1]);
    });

    /* the route, barely there */
    x.fillStyle = `rgba(${ink},0.1)`;
    const steps = Math.ceil((arc.x1 - arc.x0) / cw);
    for (let i = 0; i <= steps; i++) {
      const p = at(i / steps);
      const cc = Math.floor(p.x / cw), rr = Math.floor(p.y / ch);
      if (cov[rr * cols + cc] > 0.02) continue;
      x.fillText('-', (cc + 0.5) * cw, (rr + 0.5) * ch);
    }

    /* the note: a small sealed block, marching its glyphs as the app's seal does; a grey wake behind it */
    if (show > 0.01) {
      const nc = Math.max(4, Math.min(14, Math.round(marks[0].R * 0.5 / cw))), nr = marks[0].R > 200 ? 3 : 2;
      for (let i = 1; i <= 10; i++) {
        const uu = u - dir * i * 0.012;
        if (uu < 0 || uu > 1) break;
        const p = at(uu);
        x.fillStyle = `rgba(${ink},${(0.22 * (1 - i / 11) * show).toFixed(3)})`;
        x.fillText('=', p.x, p.y);
      }
      const p = at(u), step = Math.floor(t * 1.6);
      /* the note sits on its own cells: clear what lies under it */
      if (show > 0.5) x.clearRect(p.x - (nc / 2 + 0.2) * cw, p.y - (nr / 2 + 0.1) * ch, (nc + 0.4) * cw, (nr + 0.2) * ch);
      x.fillStyle = `rgba(${ORANGE},${(0.95 * show).toFixed(3)})`;
      for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
        const k = (((r ? c - step : c + step) + r * 3) % SEAL.length + SEAL.length) % SEAL.length;
        x.fillText(SEAL[k], p.x + (c - (nc - 1) / 2) * cw, p.y + (r - (nr - 1) / 2) * ch);
      }
    }
  }

  /* the loop */
  let raf = 0, shown = false, seen = false, last = 0, t0 = performance.now(), ready = false;
  const live = () => shown && seen && !document.hidden;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / 20) return;
    last = now;
    draw((now - t0) / 1000);
  }
  /* reduced motion: the note halfway across */
  const still = () => draw(TRAVEL * 0.5);
  function resize() { layout(); ready = true; if (!raf) still(); }
  function update() {
    const on = live();
    if (on && !ready) resize();
    if (on && !reduce && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if ((!on || reduce) && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (on && reduce) still();
  }

  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === 'hero') { shown = d.el === root; if (shown) { ready = false; requestAnimationFrame(() => { resize(); update(); }); } else update(); }
    else if (d.section === '*') { shown = !root.hidden; ready = false; update(); }
  });
  document.addEventListener('tacit:theme', () => { colours(); if (!raf && shown && ready) still(); });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; update(); }).observe(root);
  new ResizeObserver(() => { if (shown) resize(); }).observe(host);
  colours();
  shown = !root.hidden;
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { if (shown) { resize(); update(); } });
})();
