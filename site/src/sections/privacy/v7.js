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
