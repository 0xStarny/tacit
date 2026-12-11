/* Verify, direction 3: a beam balance. Sealed inputs land on one pan and tip it; sealed outputs land on the other and
   the beam comes level. Nobody reads an amount, everybody sees that the books balance. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const stEl = root.querySelector('[data-v3-st]');
  const ST = ['Inputs placed', 'Outputs placed, level', 'Checked by anyone'];
  let shown = -1;
  D3N.scene({
    key: 'verify', root,
    draw(c) {
      const s = c.s, t = c.t;
      const orbit = -0.35 + smooth(1, 2, s) * 0.5 + (c.reduce ? 0 : Math.sin(t * 0.3) * 0.06);
      c.cam([Math.sin(orbit) * c.fit(2.1, 0.95), 0.9, Math.cos(orbit) * c.fit(2.1, 0.95)], [0, -0.1, 0]);
      const ins = smooth(0, 0.6, c.f), outs = smooth(0.2, 0.9, s);
      const tilt = 0.2 * ins * (1 - outs) + (c.reduce ? 0 : Math.sin(t * 2.2) * 0.012 * (1 - outs * 0.7));
      /* stand */
      c.box(M.of(M.T(0, -1.55, 0), M.S(1.4, 0.14, 0.7)), { a: 0.7, gain: 0.85 });
      c.box(M.of(M.T(0, -0.35, 0), M.S(0.1, 2.3, 0.1)), { a: 0.75 });
      c.box(M.of(M.T(0, 0.85, 0), M.S(0.22, 0.22, 0.22)), { a: 0.9 });
      /* beam */
      const beam = M.of(M.T(0, 0.85, 0.16), M.RZ(tilt));
      c.box(M.mul(beam, M.S(3.1, 0.08, 0.08)), { a: 0.85 });
      for (const side of [-1, 1]) {
        const end = M.apply(beam, side * 1.45, 0, 0);
        const px = end[0], py = end[1] - 1.25;
        c.lines([end[0], end[1], end[2], px - 0.45, py, 0.16, end[0], end[1], end[2], px + 0.45, py, 0.16], { a: 0.45, w: 0.5 });
        c.coin(M.of(M.T(px, py, 0.16), M.RX(-Math.PI / 2), M.S(0.62, 0.62, 0.5)), { front: 'seal', back: 'seal', a: 0.7, gain: 0.8 });
        const n = 2, land = side < 0 ? ins : outs;
        for (let i = 0; i < n; i++) {
          const drop = clamp(land * 1.6 - i * 0.6);
          if (drop <= 0) continue;
          const y = py + 0.1 + i * 0.13 + (1 - smooth(0, 1, drop)) * 1.6;
          c.coin(M.of(M.T(px + (i ? 0.05 : -0.04), y, 0.16), M.RX(-Math.PI / 2 + 0.12), M.RZ(i * 0.9 + side), M.S(0.42)), { front: 'tac', back: 'tac', a: smooth(0, 0.3, drop) });
        }
      }
    },
    after(c, v) {
      if (v.kind !== 'stage' || !stEl) return;
      const k = clamp(Math.round(c.s), 0, 2);
      if (k !== shown) { shown = k; stEl.textContent = ST[k]; }
    },
  });
})();
