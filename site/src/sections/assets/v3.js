/* Assets, direction 3: four notes stacked like coins. The one being read slides out of the stack and stands up to show
   its face; the amount band stays sealed on every one. */
(() => {
  const root = document.querySelector('#assets > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const seg = root.querySelectorAll('[data-a3s]');
  const FACES = ['tac', 'teth', 'cbtc', 'cusd'];
  let shown = -1;
  D3N.scene({
    key: 'assets', root,
    draw(c) {
      const s = c.s;
      c.cam([0, 1.2, c.fit(2.05, 0.9)], [0, 0.05, 0]);
      const sway = c.reduce ? 0 : Math.sin(c.t * 0.45) * 0.18;
      for (let k = 3; k >= 0; k--) {
        const out = smooth(0, 1, 1 - Math.abs(s - k));
        const y = -1.05 + (3 - k) * 0.17;
        /* blend the two poses through their translations and a turn about x */
        const tx = lerp(-0.55, 0.55, out), ty = lerp(y, 0.35 + Math.sin(out * Math.PI) * 0.25, out), tz = lerp(-0.2, 0.35, out);
        const m = M.of(M.T(tx, ty, tz), M.RY(lerp(0.3 + k * 0.07, -0.35 + sway, out)), M.RX(lerp(-Math.PI / 2, 0.05, out)), M.S(lerp(0.8, 0.9, out)));
        c.coin(m, { front: FACES[k], a: lerp(0.62, 1, out) });
      }
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = clamp(Math.round(c.s), 0, 3);
      if (k === shown) return;
      shown = k;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.a3s === k)));
    },
  });
})();
