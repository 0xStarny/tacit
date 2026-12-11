/* Privacy, direction 6: two equal cards, hidden and public. Under the public list, the transaction graph anyone can
   read, drawn in characters: addresses as small rings, payments as lines, and a note entering the pool in orange.
   The graph is fixed per size, only the travelling payments move. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#privacy > .v[data-v="6"]');
  if (!D || !root) return;
  let nodes = null, edges = null, key = '';
  function build(W, H) {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = Math.max(8, Math.round(W / 46));
    nodes = Array.from({ length: n }, (_, i) => ({ x: 24 + (i + rnd() * 0.6) * ((W - 48) / n), y: 22 + rnd() * (H - 44) }));
    edges = [];
    for (let i = 0; i < n; i++) {
      const a = Math.min(n - 1, i + 1 + Math.floor(rnd() * 2)), b = Math.min(n - 1, i + 2 + Math.floor(rnd() * 3));
      if (a !== i) edges.push([i, a, rnd()]);
      if (b !== i && b !== a && rnd() > 0.4) edges.push([i, b, rnd()]);
    }
  }
  D.art(root.querySelector('.p6-art'), (x, W, H, t) => {
    const k = Math.round(W) + 'x' + Math.round(H);
    if (k !== key) { key = k; build(W, H); }
    x.lineCap = 'round';
    x.strokeStyle = 'rgba(235,235,232,.6)'; x.lineWidth = 5;
    for (const [a, b] of edges) { x.beginPath(); x.moveTo(nodes[a].x, nodes[a].y); x.lineTo(nodes[b].x, nodes[b].y); x.stroke(); }
    for (const p of nodes) {
      x.fillStyle = 'rgba(240,240,237,1)';
      x.beginPath(); x.arc(p.x, p.y, 10, 0, Math.PI * 2); x.fill();
    }
    /* payments travelling along the edges; every fifth one is a note entering the pool */
    edges.forEach(([a, b, r], i) => {
      const f = (t * 0.18 + r) % 1, A = nodes[a], B = nodes[b];
      const px = A.x + (B.x - A.x) * f, py = A.y + (B.y - A.y) * f;
      x.fillStyle = i % 5 === 0 ? '#F7931A' : 'rgba(255,255,255,1)';
      x.beginPath(); x.arc(px, py, i % 5 === 0 ? 10 : 6, 0, Math.PI * 2); x.fill();
    });
  }, { size: 11, k: 2 });
})();
