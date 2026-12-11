/* Hero v10: two quiet drawings in characters, both grey.
   - the field: envelope security tint, two families of fine diagonal lines in "/" and "\" (an "x" where they cross),
     gently warped so they bend like guilloche, drifting very slowly. It thins out toward the copy, the top and the bottom.
   - the seal on the Portfolio total: two rows of seal glyphs marching sideways, a soft band of ink crossing
     them every few seconds. That is the only lively thing on the screen.
   Runs only while v10 is the shown hero and on screen; a still frame for reduced motion; pixel ratio capped at 2. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="10"]');
  if (!root) return;
  const wrap = root.querySelector('.h10');
  const art = root.querySelector('.h10-art canvas');
  const seal = root.querySelector('.h10-seal');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = (s) => `500 ${s}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const SEAL = '#%x#%##x%#=+%#x';

  let ink = '228,228,225', tint = '124,125,133';
  function colours() {
    const cs = getComputedStyle(root);
    const rgb = (s) => (s.match(/\d+(\.\d+)?/g) || []).slice(0, 3).join(',');
    ink = rgb(cs.color) || ink;
    const probe = document.createElement('i'); probe.style.color = 'var(--tint)'; root.append(probe);
    tint = rgb(getComputedStyle(probe).color) || tint; probe.remove();
  }

  /* ---------- the field ---------- */
  const fx = art.getContext('2d');
  let FW = 0, FH = 0, fdpr = 1, cw = 8, chh = 17, fsize = 13, phone = false;
  function sizeField() {
    const r = art.getBoundingClientRect();
    FW = Math.round(r.width); FH = Math.round(r.height);
    fdpr = Math.min(2, devicePixelRatio || 1);
    art.width = Math.max(1, FW * fdpr); art.height = Math.max(1, FH * fdpr);
    phone = innerWidth <= 760;
    fsize = FW > 1100 ? 15 : FW > 600 ? 13 : 12;
    fx.font = FONT(fsize);
    cw = fx.measureText('M').width || fsize * 0.6; chh = Math.round(fsize * 1.32);
  }
  const bins = [[], [], [], [], [], []];
  function drawField(t) {
    fx.setTransform(fdpr, 0, 0, fdpr, 0, 0);
    fx.clearRect(0, 0, FW, FH);
    if (!FW || !FH) return;
    fx.font = FONT(fsize); fx.textBaseline = 'middle'; fx.textAlign = 'center';
    for (const b of bins) b.length = 0;
    const cols = Math.ceil(FW / cw), rows = Math.ceil(FH / chh);
    const P = Math.max(40, Math.min(70, FW / 18)), w = 0.11;
    for (let r = 0; r < rows; r++) {
      const py = (r + 0.5) * chh, y = py / FH;
      const fy = phone ? smooth(0, .12, y) * (1 - smooth(.9, 1, y)) : smooth(0, .16, y) * (1 - smooth(.8, 1, y));
      if (fy < 0.02) continue;
      for (let c = 0; c < cols; c++) {
        const px = (c + 0.5) * cw, x = px / FW;
        const fxx = phone ? 1 : smooth(0, .3, x);
        const k = fxx * fy;
        if (k < 0.02) continue;
        /* the warp: the lines bend slowly, like the guilloche of a cheque */
        const wa = 16 * Math.sin(py * 0.0055 + t * 0.05) + 11 * Math.sin(px * 0.0042 - t * 0.037);
        const wb = 14 * Math.sin(px * 0.005 + t * 0.043 + 1.7) + 9 * Math.sin(py * 0.0047 - t * 0.031);
        let a = ((px + py + wa) / P + t * 0.018) % 1; if (a < 0) a += 1;
        let b = ((px - py + wb) / (P * 1.07) - t * 0.014) % 1; if (b < 0) b += 1;
        const da = Math.min(a, 1 - a), db = Math.min(b, 1 - b);
        const onA = da < w, onB = db < w;
        if (!onA && !onB) continue;
        /* a large, slow swell of strength so the tint is never flat */
        const swell = Math.pow(0.5 + 0.5 * Math.sin(px * 0.0021 + py * 0.0017 + t * 0.06), 1.4);
        const v = k * (0.2 + 0.8 * swell) * (onA && onB ? 1 : 1 - Math.min(da, db) / w * 0.5);
        const level = Math.min(5, Math.floor(v * 6));
        if (level < 1) continue;
        bins[level].push(px, py, onA && onB ? 'x' : onA ? '/' : '\\');
      }
    }
    for (let l = 1; l < 6; l++) {
      const arr = bins[l]; if (!arr.length) continue;
      fx.fillStyle = `rgba(${ink},${(0.02 + l * 0.024).toFixed(3)})`;
      for (let i = 0; i < arr.length; i += 3) fx.fillText(arr[i + 2], arr[i], arr[i + 1]);
    }
  }

  /* ---------- the seal: two rows of the app's seal glyphs, marching sideways a character at a time (as the
     app's .seal.live does), the rows in opposite directions, with a slow band of brighter ink crossing them ---------- */
  const sx = seal.getContext('2d');
  let SW = 0, SH = 0, sdpr = 1, ssize = 16, scw = 9.6, sch = 16, scols = 0, srows = 2;
  function sizeSeal() {
    SW = seal.clientWidth; SH = seal.clientHeight;
    const scale = parseFloat(getComputedStyle(root).getPropertyValue('--h10-s')) || 1;
    sdpr = Math.min(2, (devicePixelRatio || 1) * scale);
    seal.width = Math.max(1, Math.round(SW * sdpr)); seal.height = Math.max(1, Math.round(SH * sdpr));
    srows = SH >= 30 ? 2 : 1;
    ssize = Math.max(10, Math.round((SH - 4) / srows / 1.02));
    sx.font = FONT(ssize);
    scw = sx.measureText('M').width || ssize * 0.6; sch = ssize * 1.02;
    scols = Math.ceil((SW - 4) / scw);
  }
  function drawSeal(t) {
    sx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
    sx.clearRect(0, 0, SW, SH);
    if (!SW) return;
    sx.font = FONT(ssize); sx.textBaseline = 'top'; sx.textAlign = 'left';
    const step = reduce ? 0 : Math.floor(t * 1.6);
    const band = ((t / 7) % 1) * 1.8 - 0.4;
    const top = (SH - srows * sch) / 2 + 1;
    const n = SEAL.length;
    for (let r = 0; r < srows; r++) for (let c = 0; c < scols; c++) {
      const k = (((r ? c - step : c + step) + r * 5) % n + n) % n;
      const x = (c + 0.5) / scols;
      const d = x - band;
      const lift = reduce ? 0 : Math.exp(-(d * d) / 0.02);
      sx.fillStyle = `rgba(${lift > 0.4 ? ink : tint},${(0.62 + 0.3 * lift).toFixed(3)})`;
      sx.fillText(SEAL[k], 2 + c * scw, top + r * sch);
    }
  }

  /* ---------- the loop ---------- */
  let raf = 0, shown = false, seen = false, last = 0, t0 = performance.now(), sized = false;
  const live = () => shown && seen && !document.hidden;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / 14) return;
    last = now;
    const t = (now - t0) / 1000;
    drawField(t); drawSeal(t);
  }
  function still() { const t = 8; drawField(t); drawSeal(t); }
  function resize() { sizeField(); sizeSeal(); sized = true; if (!raf) still(); }
  function update() {
    const on = live();
    wrap.classList.toggle('is-on', on && !reduce);
    if (on && !sized) resize();
    if (on && !reduce && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if ((!on || reduce) && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (on && reduce) still();
  }

  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === 'hero') { shown = d.el === root; if (shown) { sized = false; requestAnimationFrame(() => { resize(); update(); }); } else update(); }
    else if (d.section === '*') { shown = !root.hidden; sized = false; update(); }
  });
  document.addEventListener('tacit:theme', () => { colours(); if (!raf && shown) still(); });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; update(); }).observe(root);
  new ResizeObserver(() => { if (shown) resize(); }).observe(wrap);
  colours();
  shown = !root.hidden;
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { if (shown) { resize(); update(); } });
})();
