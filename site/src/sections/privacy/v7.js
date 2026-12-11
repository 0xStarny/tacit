/* Privacy v7: two drawings in characters. Hidden: the envelope tint, with one note sealed in the middle, its
   outline dashed like a private field. Public: the transaction graph, readable by anyone, value moving along it. */
(() => {
  const root = document.querySelector('#privacy > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const SEAL = '#%#x#%##x%###%#x';

  Z7.art(root.querySelector('[data-art="tint"]'), {
    section: 'privacy', res: 'cell', fps: 10,
    size: (W) => (W > 600 ? 13 : 11),
    draw(S, t) {
      const { cols: C, rows: R, ctx, m, col } = S;
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
      const low = [], mid = [], seal = [], edge = [];
      const nw = Math.max(10, Math.round(C * 0.5)), nh = Math.max(4, Math.round(R * 0.34));
      const x0 = Math.floor((C - nw) / 2), y0 = Math.floor((R - nh) / 2), x1 = x0 + nw, y1 = y0 + nh;
      const step = Math.floor(t * 2.5);
      for (let r = 0; r < R; r++) {
        const wob = Math.round(1.4 * Math.sin(r * 0.35 + t * 0.5));
        for (let c = 0; c < C; c++) {
          const inX = c >= x0 && c < x1, inY = r >= y0 && r < y1;
          if (inX && inY) {
            const onEdge = r === y0 || r === y1 - 1 || c === x0 || c === x1 - 1;
            if (onEdge) { if ((c + r) % 3 !== 2) edge.push(c, r, r === y0 || r === y1 - 1 ? '-' : '|'); continue; }
            if (c > x0 + 1 && c < x1 - 2 && r > y0 && r < y1 - 1) seal.push(c, r, SEAL[(c + step + r * 5) % SEAL.length]);
            continue;
          }
          const a = ((c + wob + 2 * r) % 6 + 6) % 6 === 0, b = ((c - wob - 2 * r) % 6 + 6) % 6 === 0;
          if (!a && !b) continue;
          const dx = Math.abs(c / C - 0.5) * 2, dy = Math.abs(r / R - 0.5) * 2;
          (Math.max(dx, dy) < 0.75 ? mid : low).push(c, r, a && b ? 'X' : a ? '/' : '\\');
        }
      }
      Z7.paint(ctx, m, [[col.base, 0.32, low], [col.base, 0.6, mid], [col.dim, 0.85, seal], [col.sig, 0.9, edge]]);
    },
  });

  const N = [[.14, .30], [.30, .62], [.36, .20], [.52, .44], [.50, .80], [.70, .24], [.74, .62], [.88, .40], [.18, .82], [.90, .80]];
  const E = [[0, 2], [0, 1], [1, 3], [2, 3], [3, 5], [3, 6], [5, 7], [6, 7], [1, 8], [4, 6], [6, 9], [4, 8], [1, 4]];
  Z7.art(root.querySelector('[data-art="graph"]'), {
    section: 'privacy', res: 0.5, fps: 20,
    size: (W) => (W > 600 ? 12 : 10),
    draw(S, t) {
      const x = S.sx, w = S.src.width, h = S.src.height, u = Math.min(w, h);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      const P = N.map(([a, b], i) => [w * (a + 0.012 * Math.sin(t * 0.4 + i)), h * (b + 0.015 * Math.cos(t * 0.33 + i * 2))]);
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = u * 0.012;
      for (const [a, b] of E) { x.beginPath(); x.moveTo(...P[a]); x.lineTo(...P[b]); x.stroke(); }
      x.lineWidth = u * 0.022; x.strokeStyle = '#fff';
      P.forEach(([px, py], i) => { x.beginPath(); x.arc(px, py, u * (i % 3 === 0 ? 0.055 : 0.04), 0, Math.PI * 2); x.stroke(); });
      E.forEach(([a, b], i) => {
        const f = ((t * 0.18 + i * 0.37) % 1);
        const px = P[a][0] + (P[b][0] - P[a][0]) * f, py = P[a][1] + (P[b][1] - P[a][1]) * f;
        x.fillStyle = '#fff'; x.fillRect(px - u * 0.018, py - u * 0.018, u * 0.036, u * 0.036);
      });
      return true;
    },
  });
})();
