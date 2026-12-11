/* How it works, direction 3: two rails of blocks, Bitcoin above the line and Ethereum below. The note sits on a
   Bitcoin block, waits out 24 confirmations, crosses by proof, works in the pool, and comes back. Where it left,
   only its outline stays: a note is never live on both chains. */
(() => {
  const root = document.querySelector('#how > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const nameEl = root.querySelector('[data-w3-n]');
  const confEl = root.querySelector('[data-w3-c]');
  const NAMES = ['Sealed on Bitcoin', 'Proven across', 'Private on Ethereum', 'Back to Bitcoin'];
  const KEY = [[-1.4, -1.1], [0, 0], [1.4, 1.1], [-0.3, -1.1]];
  let shownK = -1, shownC = -1;
  const at = (s) => {
    const k = Math.min(2, Math.floor(s)), e = smooth(0, 1, s - k);
    const a = KEY[k], b = KEY[Math.min(3, k + 1)];
    return [lerp(a[0], b[0], e), lerp(a[1], b[1], e)];
  };
  D3N.scene({
    key: 'how', root,
    draw(c) {
      const s = c.s, t = c.t;
      c.cam([0.7, 4.3, c.fit(2.3, 0.98) * 0.66], [0, -0.1, 0.25]);
      const view = M.RY(-0.22);
      const at3 = (x, y, z) => M.apply(view, x, y, z).slice(0, 3);
      /* Bitcoin at the back: big blocks, slow. Ethereum in front: thin blocks, quick. The line between is the proof boundary. */
      const bs = c.reduce ? 0 : (t * 0.05) % 1, es = c.reduce ? 0 : (t * 0.45) % 1;
      for (let i = -4; i <= 4; i++) {
        const x = (i - bs) * 0.95, edge = 1 - smooth(2.1, 2.9, Math.abs(x));
        if (edge > 0.02) c.box(M.of(view, M.T(x, 0, -1.1), M.S(0.7, 0.45, 0.7)), { a: 0.6 * edge, gain: 0.95 });
      }
      for (let i = -9; i <= 9; i++) {
        const x = (i - es) * 0.42, edge = 1 - smooth(2.1, 2.9, Math.abs(x));
        if (edge > 0.02) c.box(M.of(view, M.T(x, -0.08, 1.1), M.S(0.3, 0.16, 0.55)), { a: 0.4 * edge, gain: 0.85 });
      }
      c.lines([-4, -0.2, 0, 4, -0.2, 0], { a: 0.4, w: 0.7 }, view);
      /* the 24 confirmations, a row of small blocks along the Bitcoin rail */
      const conf = Math.round(24 * smooth(0.15, 0.95, s));
      for (let i = 0; i < conf; i++) c.box(M.of(view, M.T(-1.15 + i * 0.15, -0.15, -0.55), M.S(0.1)), { a: 0.85, gain: 1.1 });
      /* the proof path the note travels */
      const sEnd = Math.min(3, s), pts = [];
      for (let i = 0; i <= 40; i++) { const p = at((i / 40) * sEnd); pts.push(at3(p[0], 0.75 + Math.sin(((i / 40) * sEnd % 1) * Math.PI) * 0.5, p[1])); }
      if (sEnd > 0.05) c.path(pts, { a: 0.32, w: 0.55 });
      /* the outline left on the chain the note crossed out of */
      const ghost = s > 1.6 && s < 2.6 ? KEY[0] : s >= 2.6 ? KEY[2] : null;
      if (ghost) c.wire(M.of(view, M.T(ghost[0], 0.75, ghost[1]), M.RY(0.3), M.S(0.5)), { a: 0.4, w: 0.5 });
      const p = at(s), hop = Math.sin((s % 1) * Math.PI) * 0.5 * (s < 3 ? 1 : 0);
      const spin = (c.reduce ? 0 : t * 0.7) + s * Math.PI;
      c.coin(M.of(view, M.T(p[0], 0.75 + hop, p[1]), M.RY(0.3 + Math.sin(spin) * 0.35), M.RX(-0.25), M.S(0.5)), { front: 'tac', back: 'curve' });
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = clamp(Math.round(c.s), 0, 3), n = Math.round(24 * smooth(0.15, 0.95, c.s));
      if (k !== shownK && nameEl) { shownK = k; nameEl.textContent = NAMES[k]; }
      if (n !== shownC && confEl) { shownC = n; confEl.textContent = `${n} of 24`; }
    },
  });
})();
