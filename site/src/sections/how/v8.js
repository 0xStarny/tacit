/* How it works v8. First the small art helper the four v8/v9 proposals of How and Verify share (window.TacitArt8):
   one canvas kept alive only while its variant is shown, on screen and the tab visible; it either fills a source canvas
   that TacitAscii.post() turns into characters, or paints glyphs itself. Pixel ratio capped at 2; with
   prefers-reduced-motion it draws one still frame, and again only when asked. Then the stepper itself. */
(() => {
  if (window.TacitArt8) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const measure = (s) => (window.TacitAscii ? TacitAscii.measure(s) : { w: s * 0.6, h: Math.round(s * 1.32), size: s });
  const prop = (el, n, fb) => getComputedStyle(el).getPropertyValue(n).trim() || fb;
  const colors = (el) => ({ base: prop(el, '--ink-3', '#86878D'), ink: prop(el, '--ink', '#E4E4E1'), dim: prop(el, '--ink-2', '#9A9BA1'), sig: prop(el, '--signal', '#F7931A'), line: prop(el, '--line-3', 'rgba(228,228,225,.22)') });

  function art(host, o) {
    const cv = host.querySelector('canvas') || host.appendChild(document.createElement('canvas'));
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d');
    const src = document.createElement('canvas');
    const sx = src.getContext('2d', { willReadFrequently: true });
    const S = { host, cv, ctx, src, sx, W: 0, H: 0, dpr: 1, m: null, cols: 0, rows: 0, col: colors(host) };
    let raf = 0, t = 0, last = 0, acc = 0, onScreen = false;
    const fps = o.fps || 24;
    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      S.dpr = Math.min(2, devicePixelRatio || 1);
      S.W = r.width; S.H = r.height;
      cv.width = Math.round(S.W * S.dpr); cv.height = Math.round(S.H * S.dpr);
      S.m = measure(typeof o.size === 'function' ? o.size(S.W, S.H) : o.size || 12);
      S.cols = Math.ceil(S.W / S.m.w); S.rows = Math.ceil(S.H / S.m.h);
      const k = (o.res || 0.5) * S.dpr;
      src.width = Math.max(1, Math.round(S.W * k)); src.height = Math.max(1, Math.round(S.H * k)); S.k = k;
      S.col = colors(host);
      return true;
    }
    function draw() {
      if (!S.W && !resize()) return;
      const post = o.draw(S, t);
      if (post && window.TacitAscii) TacitAscii.post(src, cv, { W: S.W, H: S.H, dpr: S.dpr, size: S.m.size, base: S.col.base, ink: S.col.ink, sig: S.col.sig });      if (o.after) o.after(S, t);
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
      if (!reduce) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) draw(); }).observe(host);
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; onScreen ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { S.W = 0; start(); } }); });
    document.addEventListener('tacit:theme', () => { S.col = colors(host); if (S.W) draw(); });
    return { S, draw, start, stop, get live() { return live(); } };
  }

  /* glyph layers: [[color, alpha, [c, r, ch, ...]], ...] */
  function paint(S, layers) {
    const x = S.ctx, m = S.m;
    x.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    x.font = FONT(m.size); x.textBaseline = 'top';
    for (const [color, alpha, arr] of layers) {
      if (!arr.length) continue;
      x.fillStyle = color; x.globalAlpha = alpha;
      for (let i = 0; i < arr.length; i += 3) x.fillText(arr[i + 2], arr[i] * m.w, arr[i + 1] * m.h);
    }
    x.globalAlpha = 1;
  }

  /* the Bitcoin tip height from mempool.space, shared and refreshed once a minute while someone asks */
  let tip = null, tipAt = 0, pending = null;
  async function height() {
    if (tip && Date.now() - tipAt < 60000) return tip;
    if (pending) return pending;
    pending = fetch('https://mempool.space/api/blocks/tip/height', { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((s) => { const n = parseInt(s, 10); if (n > 0) { tip = n; tipAt = Date.now(); } return tip; })
      .catch(() => tip)
      .finally(() => { pending = null; });
    return pending;
  }

  /* the Tacit mark (ring and t on a 32 grid) as per-cell coverage for a cols x rows glyph grid; k = share of the
     shorter side it fills. Cached per size. */
  const logos = new Map();
  function logo(cols, rows, m, k = 0.84) {
    const id = `${cols}x${rows}x${m.size}x${k}`;
    if (logos.has(id)) return logos.get(id);
    const R = 3, cw = cols * R, ch = Math.round(rows * R * m.h / m.w);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true });
    const s = Math.min(cw, ch) / 32 * k, ox = (cw - 32 * s) / 2, oy = (ch - 32 * s) / 2;
    x.setTransform(s, 0, 0, s, ox, oy); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#f00'; x.lineWidth = 2.5; x.beginPath(); x.arc(16, 16, 13, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#0f0'; x.lineWidth = 2.8; x.beginPath(); x.moveTo(17.5, 7); x.lineTo(13, 22.5); x.quadraticCurveTo(13, 25, 18, 24); x.stroke();
    x.lineWidth = 2.4; x.beginPath(); x.moveTo(10, 11); x.lineTo(21, 11); x.stroke();
    const d = x.getImageData(0, 0, cw, ch).data, ry = ch / rows;
    const ring = new Float32Array(cols * rows), tee = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      let a = 0, b = 0, n = 0;
      for (let yy = Math.floor(r * ry); yy < Math.min(ch, Math.floor((r + 1) * ry)); yy++) for (let xx = q * R; xx < (q + 1) * R; xx++) { const i = (yy * cw + xx) * 4; a += d[i]; b += d[i + 1]; n++; }
      if (n) { ring[r * cols + q] = a / n / 255; tee[r * cols + q] = b / n / 255; }
    }
    const out = { ring, tee };
    logos.set(id, out);
    return out;
  }

  window.TacitArt8 = { art, paint, measure, colors, FONT, reduce, height, logo };
})();

(() => {
  const root = document.querySelector('#how > .v[data-v="8"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const tabs = [...root.querySelectorAll('.h8-bar .box-tabs a')];
  const legend = [...root.querySelectorAll('.h8-legend span')];
  const title = $('title'), text = $('text'), where = $('where'), check = $('check'), conf = $('conf');
  const prev = $('prev'), next = $('next');

  const STEPS = [
    { title: 'Your note starts on Bitcoin', where: 'Bitcoin', check: 'Any indexer running the spec', conf: 'Not needed yet', zone: 0,
      text: 'It sits in a Taproot envelope. Its amount is a Pedersen commitment with a range proof, so anyone can check that the books balance and only your key can read it.' },
    { title: 'A proof carries it across', where: 'Crossing', check: 'An SP1 program', conf: '', zone: 1,
      text: 'You burn the note on Bitcoin, paying only BTC. A relay of every Bitcoin header feeds an SP1 program, and Ethereum accepts its result after 24 confirmations.' },
    { title: 'The same note, now on Ethereum', where: 'Ethereum', check: 'The private pool', conf: '24 of 24', zone: 2,
      text: 'It is the same secp256k1 commitment on both chains, so nothing is reissued and nobody holds it for you. In the private pool you can swap, borrow, farm or pay, without gas.' },
    { title: 'And back to Bitcoin', where: 'Crossing', check: 'An SP1 light-client proof', conf: 'Not needed', zone: 1,
      text: 'To come back, an SP1 light-client proof of the pool is verified on the Bitcoin side. No multisig, federation or attestor set signs a bridge message, either way.' },
  ];
  let step = 0, since = 0, auto = !A.reduce, clock = 0;

  function set(k, user) {
    step = (k + STEPS.length) % STEPS.length;
    since = 0;
    if (user) auto = false;
    const s = STEPS[step];
    tabs.forEach((a, i) => { const on = i === step; on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(on)); });
    legend.forEach((l, i) => l.classList.toggle('on', i === s.zone));
    title.textContent = s.title; text.textContent = s.text; where.textContent = s.where; check.textContent = s.check;
    conf.textContent = s.conf || '0 of 24';
    conf.classList.toggle('n', /\d/.test(conf.textContent));
    prev.disabled = step === 0;
    next.textContent = step === STEPS.length - 1 ? 'Start again' : 'Next step';
    [where, check].forEach((el) => { el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 700); });
    if (A.reduce) { if (step === 1) conf.textContent = '24 of 24'; scene.draw(); }
  }
  tabs.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); set(i, true); }));
  prev.addEventListener('click', () => set(step - 1, true));
  next.addEventListener('click', () => set(step + 1, true));
  root.querySelector('.h8-bar .box-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); set(step + (e.key === 'ArrowRight' ? 1 : -1), true); tabs[step].focus();
  });

  /* the scene, drawn in a small source canvas and posted as characters */
  const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const note = { x: -1, y: -1 };
  let lastT = 0, marks = null;
  const scene = A.art(root.querySelector('.h8-art'), {
    res: 0.5, fps: 24,
    size: (W) => (W > 1100 ? 12 : W > 600 ? 11 : 8),
    draw(S, t) {
      const x = S.sx, w = S.src.width, h = S.src.height, narrow = w / h < 2, u = narrow ? Math.min(w / 11, h / 6) : Math.min(w / 18, h / 6.4);
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      if (!A.reduce) {
        since += dt; if (step !== 0) clock += dt;
        if (auto && since > 7.5) set(step + 1, false);
        if (step === 1) { const c = Math.min(24, Math.floor(since / 4.2 * 24)); conf.textContent = c + ' of 24'; }
      }
      const p = A.reduce ? 1 : ease(since / 4.2);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const zone = STEPS[step].zone;
      const lit = (z) => (z === zone ? 1 : 0.55);
      const cy = h * 0.5;

      /* Bitcoin: a strip of blocks; a new one slides in now and then */
      const bs = u * 1.5, gap = u * 0.55, right = w * (narrow ? 0.3 : 0.33);
      /* blocks move only while the note is away (the clock pauses on step one), so the note never jumps */
      const slide = A.reduce ? 0 : ease(((clock % 6) - 4.8) / 1.2);
      x.save(); x.beginPath(); x.rect(0, 0, right + u * 0.2, h); x.clip();
      for (let k = -1; k < 7; k++) {
        const bx = right - bs - (k + slide) * (bs + gap);
        const a = lit(0) * (k === -1 ? slide : 1) * Math.max(0, 1 - Math.max(0, k - 2) * 0.2);
        if (a <= 0.01 || bx + bs < 0) continue;
        x.globalAlpha = a;
        x.strokeStyle = '#fff'; x.lineWidth = u * 0.16; x.strokeRect(bx, cy - bs / 2, bs, bs);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = u * 0.07;
        x.beginPath(); for (let q = 1; q < 4; q++) { const yy = cy - bs / 2 + q * bs / 4; x.moveTo(bx + u * 0.3, yy); x.lineTo(bx + bs - u * 0.3, yy); } x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = u * 0.1;
        x.beginPath(); x.moveTo(bx - gap, cy); x.lineTo(bx, cy); x.stroke();
      }
      x.restore(); x.globalAlpha = 1;
      const tipX = right - bs / 2 - slide * (bs + gap); /* centre of the block that holds the note */

      /* Ethereum: the pool's ring, other people's notes moving inside it */
      const ex = w * (narrow ? 0.8 : 0.79), rr = Math.min(h * 0.38, w * (narrow ? 0.17 : 0.15));
      x.globalAlpha = lit(2);
      x.strokeStyle = '#fff'; x.lineWidth = u * 0.2; x.beginPath(); x.arc(ex, cy, rr, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = u * 0.08; x.beginPath(); x.arc(ex, cy, rr * 0.7, 0, Math.PI * 2); x.stroke();
      for (let k = 0; k < 9; k++) {
        const a = k * 0.7 + t * 0.1 * (k % 2 ? 1 : -1), d = rr * (0.25 + 0.14 * (k % 3));
        const s = u * 0.42; x.fillStyle = 'rgba(255,255,255,.75)';
        x.fillRect(ex + Math.cos(a) * d - s / 2, cy + Math.sin(a) * d - s / 2, s, s);
      }
      x.globalAlpha = 1;

      /* the proof: two lanes between the chains, the upper one out, the lower one back, with 24 marks */
      const L = right + u * 0.6, R = ex - rr - u * 0.6;
      const up = (k) => [lerp(L, R, k), cy - Math.sin(Math.PI * k) * h * 0.24 - h * 0.04];
      const dn = (k) => [lerp(R, L, k), cy + Math.sin(Math.PI * k) * h * 0.24 + h * 0.04];
      const lane = (fn, on) => {
        x.globalAlpha = on ? 1 : 0.55;
        x.strokeStyle = '#fff'; x.lineWidth = u * (on ? 0.14 : 0.08); x.setLineDash([u * 0.5, u * 0.4]);
        x.beginPath(); for (let k = 0; k <= 48; k++) { const q = fn(k / 48); k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke(); x.setLineDash([]);
      };
      lane(up, step === 1); lane(dn, step === 3);
      x.globalAlpha = 1;
      /* the 24 confirmations are painted as glyphs after the scene (see after()) */
      marks = { mid: (L + R) / 2 / S.k, y: Math.max(S.m.h * 1.5, (cy - h * 0.4) / S.k), filled: step === 1 ? Math.floor(p * 24 + 0.0001) : step === 2 ? 24 : 0 };

      /* the note: orange, always the same size, sealed; it glides to where the step puts it */
      let tx, ty;
      if (step === 0) { tx = tipX; ty = cy; }
      else if (step === 1) { [tx, ty] = up(p); }
      else if (step === 2) { const a = Math.PI + (A.reduce ? 0 : t * 0.35); tx = ex + Math.cos(a) * rr * 0.5; ty = cy + Math.sin(a) * rr * 0.5; }
      else { [tx, ty] = dn(p); }
      if (step === 3 && p >= 1) { tx = tipX; ty = cy; }
      if (note.x < 0 || A.reduce) { note.x = tx; note.y = ty; }
      const k = step === 1 || step === 3 ? 1 : Math.min(1, dt * 6);
      note.x = lerp(note.x, tx, k); note.y = lerp(note.y, ty, k);
      const ns = u * 0.95;
      x.fillStyle = '#F7931A'; x.fillRect(note.x - ns / 2, note.y - ns / 2, ns, ns);
      return true;
    },
    /* one row of 24 marks over the proof: '#' for a confirmation seen, '-' for one still to come */
    after(S) {
      if (!marks) return;
      const m = S.m, n = 24, room = Math.floor(S.cols * 0.36);
      const step2 = room >= n * 2 ? 2 : 1;
      const c0 = Math.round(marks.mid / m.w - (n * step2) / 2), r = Math.round(marks.y / m.h);
      const on = [], off = [];
      for (let k = 0; k < n; k++) (k < marks.filled ? on : off).push(c0 + k * step2, r, k < marks.filled ? '#' : '-');
      A.paint(S, [[S.col.base, 0.75, off], [S.col.ink, 1, on]]);
    },
  });

  set(0, false);

  /* the live Bitcoin height, quietly absent if mempool.space does not answer */
  const tip = $('tip'), hv = $('height');
  async function read() {
    if (root.offsetParent === null) return;
    const n = await A.height();
    if (n) { hv.textContent = n.toLocaleString('en-US'); tip.hidden = false; }
  }
  let timer = 0;
  new IntersectionObserver((es) => {
    clearInterval(timer);
    if (es[0].isIntersecting) { read(); timer = setInterval(read, 60000); }
  }).observe(root);
  document.addEventListener('tacit:show', (e) => { if (e.detail && (e.detail.section === 'how' || e.detail.section === '*') && root.offsetParent !== null) read(); });
})();
