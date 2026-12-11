/* Privacy, direction 5: a drawing of a block opened, your transfer one transaction among the others (orange, yours),
   led out to the note it carries: the asset on top, the amount under a crossing tint, the proofs below. Drawn on a
   canvas and posted as characters (TacitAscii.post). The tint drifts slowly while on screen; reduced motion, still.
   The public list reads the tETH and TAC pool's reserves from tacit.finance's farm data. */
(() => {
  const v = document.querySelector('#privacy > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const art = v.querySelector('.pv5-art'), cv = art.querySelector('canvas');
  const res = v.querySelector('[data-pv5="res"]');
  const src = document.createElement('canvas'), x = src.getContext('2d');
  const ORANGE = '#F7931A';
  let W = 0, H = 0, raf = 0, inView = false, last = 0, drift = 0, cells = null;

  /* a fixed, seeded layout of transactions, so the drawing is the same on every visit */
  function layout(rows) {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out = [];
    for (let r = 0; r < rows; r++) {
      let c = 0;
      while (c < 1) { const w = Math.min(1 - c, 0.06 + rnd() * 0.22); out.push({ r, c, w, a: 0.28 + rnd() * 0.5 }); c += w; }
    }
    return out;
  }
  function size() {
    const r = art.getBoundingClientRect();
    if (!r.width) return false;
    W = Math.round(r.width); H = Math.round(r.height);
    src.width = W; src.height = H;
    return true;
  }
  function draw() {
    if (!W && !size()) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    const pad = Math.round(H * 0.1), S = Math.round(Math.min(H - 2 * pad, W * 0.44)), bx = pad + 4, by = Math.round((H - S) / 2);
    const rows = 9, rh = S / rows;
    if (!cells) cells = layout(rows);
    // the block outline
    x.fillStyle = '#fff'; x.globalAlpha = 0.85;
    x.fillRect(bx, by, S, 2); x.fillRect(bx, by + S - 2, S, 2); x.fillRect(bx, by, 2, S); x.fillRect(bx + S - 2, by, 2, S);
    // its transactions; yours is the fifth row's widest cell
    let mine = null;
    cells.forEach((c) => { if (c.r === 4 && (!mine || c.w > mine.w)) mine = c; });
    cells.forEach((c) => {
      const cx = bx + 6 + c.c * (S - 12), cy = by + 6 + c.r * ((S - 12) / rows), w = c.w * (S - 12) - 3, h = (S - 12) / rows - 3;
      if (c === mine) { x.globalAlpha = 1; x.fillStyle = ORANGE; x.fillRect(cx, cy, w, h); x.fillStyle = '#fff'; mine.box = [cx, cy, w, h]; return; }
      x.globalAlpha = c.a; x.fillRect(cx, cy, w, h);
    });
    // the note, led out of the block
    const nx = bx + S + Math.max(28, W * 0.07), nw = W - nx - pad - 4, nh = Math.round(S * 0.86), ny = Math.round((H - nh) / 2);
    if (nw > 60 && mine && mine.box) {
      const [mx, my, mw, mh] = mine.box, ly = my + mh / 2;
      x.globalAlpha = 1; x.fillStyle = ORANGE;
      x.fillRect(mx + mw, ly - 1, nx - (mx + mw), 2);
      x.fillRect(nx, ny, nw, 3); x.fillRect(nx, ny + nh - 3, nw, 3); x.fillRect(nx, ny, 3, nh); x.fillRect(nx + nw - 3, ny, 3, nh);
      // the asset, public
      x.fillStyle = '#fff'; x.globalAlpha = 0.9;
      const ip = 14, iw = nw - 2 * ip;
      x.fillRect(nx + ip, ny + ip, Math.min(iw * 0.42, 140), Math.max(8, nh * 0.1));
      // the amount, under a crossing tint
      const tx = nx + ip, ty = ny + ip + nh * 0.22, tw = iw, th = nh * 0.4;
      x.save(); x.beginPath(); x.rect(tx, ty, tw, th); x.clip();
      x.globalAlpha = 0.55; x.lineWidth = 1.6; x.strokeStyle = '#fff';
      const step = 9, d = drift % step;
      for (let k = -th; k < tw + th; k += step) {
        x.beginPath(); x.moveTo(tx + k + d, ty); x.lineTo(tx + k + d + th, ty + th); x.stroke();
        x.beginPath(); x.moveTo(tx + k - d, ty + th); x.lineTo(tx + k - d + th, ty); x.stroke();
      }
      x.restore();
      // the proofs, public
      x.globalAlpha = 0.5;
      x.fillRect(nx + ip, ny + nh * 0.7, iw * 0.78, Math.max(4, nh * 0.05));
      x.fillRect(nx + ip, ny + nh * 0.82, iw * 0.52, Math.max(4, nh * 0.05));
    }
    x.globalAlpha = 1;
    D5.post(src, cv, W, H, 9, v);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 180) return;
    last = now; drift += 1; draw();
  }
  function start() { if (!inView || v.hidden) return; draw(); if (!D5.reduce && !raf) raf = requestAnimationFrame(loop); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  function reserves() {
    const f = D5.farms();
    if (!f) { if (D5.bad.farm) { res.textContent = 'unavailable'; res.className = 'pv5-wait'; } return; }
    const p = f.find((q) => q.pid === 0) || f[0];
    if (!p) return;
    const tac = p.ida === '0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b' ? p.a : p.b, eth = tac === p.a ? p.b : p.a;
    const n = (q, d) => q.toLocaleString('en-US', { maximumFractionDigits: d });
    res.textContent = `${n(eth, 2)} tETH and ${n(tac, 0)} TAC`;
    res.className = '';
  }

  new IntersectionObserver((es) => { inView = es[0].isIntersecting; inView ? start() : stop(); }).observe(art);
  new ResizeObserver(() => { if (!v.hidden && size()) draw(); }).observe(art);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  document.addEventListener('tacit:theme', () => { if (!v.hidden && W) draw(); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section !== 'privacy' && d.section !== '*') return;
    if (v.hidden) { stop(); return; }
    D5.need(['farm', 'tip']);
    requestAnimationFrame(() => { if (size()) draw(); start(); });
  });
  D5.on('farm', reserves);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!v.hidden && size()) draw(); });
})();
