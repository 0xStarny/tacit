/* Privacy, direction 6: two cards, hidden and public. At the foot of the public card, the transaction graph anyone can
   read, drawn in characters: addresses as small rings, payments as lines travelling right, into the pool's ring on the
   right edge. A note that enters the pool (orange) is visible up to the boundary and gone past it: inside the ring
   only the tint shows. The graph is fixed per size; only the payments move. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#privacy > .v[data-v="6"]');
  if (!D || !root) return;
  const TAU = Math.PI * 2;
  let nodes = null, edges = null, pool = null, key = '';

  function build(W, H) {
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pr = Math.min(H * 0.4, W * 0.15);
    pool = { x: W - pr - Math.max(18, W * 0.04), y: H / 2, r: pr };
    const left = 26, right = pool.x - pr - 40;
    const cols = Math.max(4, Math.round((right - left) / 96));
    nodes = [];
    for (let c = 0; c < cols; c++) {
      const per = 2 + Math.floor(rnd() * 2);
      for (let k = 0; k < per; k++) {
        nodes.push({ c, x: left + (c + 0.15 + rnd() * 0.5) * ((right - left) / (cols - 0.4)), y: 22 + ((k + 0.2 + rnd() * 0.6) / per) * (H - 44) });
      }
    }
    edges = [];
    nodes.forEach((n, i) => {
      const next = nodes.map((m, j) => [m, j]).filter(([m]) => m.c === n.c + 1);
      if (!next.length) {
        /* last column: every other address deposits into the pool */
        if (rnd() > 0.35) edges.push({ a: n, b: { x: pool.x, y: pool.y + (rnd() - 0.5) * pool.r * 0.6 }, r: rnd(), into: true });
        return;
      }
      const t1 = next[Math.floor(rnd() * next.length)][0];
      edges.push({ a: n, b: t1, r: rnd() });
      if (rnd() > 0.5) { const t2 = next[Math.floor(rnd() * next.length)][0]; if (t2 !== t1) edges.push({ a: n, b: t2, r: rnd() }); }
    });
  }

  D.art(root.querySelector('.p6-art'), (x, W, H, t) => {
    const k = Math.round(W) + 'x' + Math.round(H);
    if (k !== key) { key = k; build(W, H); }
    x.lineCap = 'round';
    /* the open graph */
    x.strokeStyle = "rgba(235,235,232,.55)"; x.lineWidth = 6;
    for (const e of edges) { x.beginPath(); x.moveTo(e.a.x, e.a.y); x.lineTo(e.b.x, e.b.y); x.stroke(); }
    x.lineWidth = 8; x.strokeStyle = "rgba(244,244,241,1)";
    for (const p of nodes) { x.beginPath(); x.arc(p.x, p.y, 13, 0, TAU); x.stroke(); }
    /* the pool: tint inside a ring */
    x.save(); x.beginPath(); x.arc(pool.x, pool.y, pool.r, 0, TAU); x.clip();
    x.fillStyle = 'rgba(235,235,232,.18)'; x.fillRect(0, 0, W, H);
    x.lineWidth = 3; x.strokeStyle = 'rgba(235,235,232,.42)';
    const ph = (t * 6) % 12;
    for (let d = -H - pool.r * 2; d < W; d += 12) { x.beginPath(); x.moveTo(d + ph, 0); x.lineTo(d + ph + H, H); x.stroke(); }
    x.restore();
    x.lineWidth = Math.max(10, pool.r * 0.12); x.strokeStyle = 'rgba(244,244,241,.95)';
    x.beginPath(); x.arc(pool.x, pool.y, pool.r, 0, TAU); x.stroke();
    /* payments on the graph; the ones heading into the pool are notes (orange), cut at the ring */
    edges.forEach((e) => {
      const f = (t * 0.16 + e.r) % 1;
      const px = e.a.x + (e.b.x - e.a.x) * f, py = e.a.y + (e.b.y - e.a.y) * f;
      if (e.into && Math.hypot(px - pool.x, py - pool.y) < pool.r + 4) return;
      x.fillStyle = e.into ? '#F7931A' : 'rgba(255,255,255,1)';
      x.beginPath(); x.arc(px, py, e.into ? 13 : 9, 0, TAU); x.fill();
    });
  }, { size: 11, k: 2 });
})();
