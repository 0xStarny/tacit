/* How it works, direction 5: two lanes in characters. Above, the last thirty Bitcoin blocks from mempool.space: the
   ones 24 or more confirmations deep are filled (their roots can be accepted), the newer ones are outlined. Below,
   the pool on Ethereum. Between them, the proof paths: headers and an SP1 proof down at the 24-deep line, the
   light-client proof back up. The drawing is still; it redraws when a block lands. */
(() => {
  const v = document.querySelector('#how > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const fig = v.querySelector('.hw5-fig'), art = v.querySelector('.hw5-art'), cv = art.querySelector('canvas');
  const age = v.querySelector('[data-hw5="age"]');
  const src = document.createElement('canvas'), x = src.getContext('2d');
  const DEEP = 24;
  let W = 0, H = 0;

  function chain() {
    const all = [...(D5.S.blocks || []), ...(D5.S.deep || [])], seen = new Set();
    return all.filter((b) => (seen.has(b.height) ? false : seen.add(b.height))).sort((a, b) => b.height - a.height);
  }
  function size() {
    const r = art.getBoundingClientRect();
    if (!r.width) return false;
    W = Math.round(r.width); H = Math.round(r.height);
    src.width = W; src.height = H;
    return true;
  }
  const rect = (rx, ry, w, h, a, t) => { x.globalAlpha = a; x.fillRect(rx, ry, w, t); x.fillRect(rx, ry + h - t, w, t); x.fillRect(rx, ry, t, h); x.fillRect(rx + w - t, ry, t, h); };

  function draw() {
    if (!W && !size()) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#fff';
    const pad = Math.max(12, Math.round(W * 0.02));
    const b = Math.round(Math.max(10, Math.min(30, (W - 2 * pad) / (30 * 1.36)))), g = Math.round(b * 0.36);
    const n = Math.floor((W - 2 * pad + g) / (b + g));
    const topY = Math.round(H * 0.1), bh = Math.round(H * 0.36), poolH = Math.round(Math.max(b * 1.3, H * 0.2)), poolY = H - Math.round(H * 0.1) - poolH;
    const list = chain(), tip = D5.S.tip || list[0]?.height || 0;
    const xOf = (i) => W - pad - b - i * (b + g);
    let bx = null;
    // the Bitcoin lane
    for (let i = 0; i < n; i++) {
      const bk = list[i], xx = xOf(i);
      if (xx < pad - 2) break;
      const depth = bk ? tip - bk.height + 1 : i + 1;
      if (i < n - 1) { x.globalAlpha = 0.4; x.fillRect(xx - g, topY + bh / 2 - 1, g, 2); }
      if (!bk) { rect(xx, topY, b, bh, 0.25, 2); continue; }
      if (depth >= DEEP) { x.globalAlpha = 0.85; x.fillRect(xx, topY, b, bh); }
      else { rect(xx, topY, b, bh, 0.8, 2); }
      if (depth === DEEP) bx = xx + b / 2;
    }
    if (bx == null) bx = xOf(DEEP - 1) + b / 2;
    // the pool lane: one ledger, its notes
    rect(pad, poolY, W - 2 * pad, poolH, 0.85, 2);
    const nb = Math.max(4, Math.round(poolH * 0.32)), ng = Math.round(nb * 1.6);
    for (let px = pad + ng; px < W - pad - nb - 6; px += nb + ng) { x.globalAlpha = 0.32; x.fillRect(px, poolY + (poolH - nb) / 2, nb, nb); }
    // the proof paths
    const y1 = topY + bh + 8, y2 = poolY - 8;
    x.globalAlpha = 0.9; x.fillRect(Math.round(bx) - 1, y1, 3, y2 - y1);
    const back = xOf(0) + b / 2;
    x.globalAlpha = 0.5; for (let yy = y1; yy < y2; yy += 10) x.fillRect(Math.round(back) - 1, yy, 2, 6);
    x.globalAlpha = 1;
    fig.style.setProperty('--hw5-x', Math.round(bx) + 'px');
    D5.post(src, cv, W, H, 9, v);
  }

  function tickAge() {
    const tip = D5.S.tip, bk = tip && chain().find((q) => q.height === tip - (DEEP - 1));
    if (bk) { age.textContent = D5.fmt.dur(Date.now() / 1000 - bk.ts) + ' ago'; age.dataset.state = 'ok'; }
    else { age.textContent = D5.bad.deep || D5.bad.blocks ? 'unavailable' : 'reading'; age.dataset.state = 'wait'; }
  }
  const redraw = () => { if (!v.hidden && (W || size())) draw(); tickAge(); };

  new ResizeObserver(() => { if (!v.hidden && size()) draw(); }).observe(art);
  document.addEventListener('tacit:theme', () => { if (!v.hidden && W) draw(); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section !== 'how' && d.section !== '*') return;
    if (v.hidden) return;
    D5.need(['tip', 'blocks', 'deep']);
    requestAnimationFrame(() => { if (size()) draw(); tickAge(); });
  });
  D5.on('blocks', redraw);
  D5.on('deep', redraw);
  D5.on('tip', redraw);
  D5.on('second', tickAge);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!v.hidden && size()) draw(); });
})();
