/* Footer, direction 3: the end of the journey. The note spins down on its edge and settles flat, like a coin set down
   on a table, exactly as the page reaches its end. */
(() => {
  const root = document.querySelector('#footer > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, clamp, smooth } = D3N;
  const band = root.querySelector('.f3-band canvas');
  D3N.scene({
    key: 'footer', root, band,
    bandState() {
      const left = document.documentElement.scrollHeight - (scrollY + innerHeight);
      const p = clamp(1 - left / (innerHeight * 0.9));
      return { s: p, f: p };
    },
    draw(c) {
      const p = c.s;
      c.cam([0, 1.2, c.fit(1.12, 1)], [0, -0.3, 0]);
      const settle = smooth(0, 1, p);
      const lean = lerp(1.35, 0.02, settle);
      const spin = (c.reduce ? 0 : c.t) * lerp(2.4, 0.15, settle) + p * 9;
      const y = -0.62 + 0.95 * Math.sin(lean) + 0.075 * Math.cos(lean);
      const m = M.of(M.T(0, y, 0),M.RY(spin), M.RX(-Math.PI / 2 + lean), M.S(0.95));
      c.coin(m, { front: 'tac', back: 'curve' });
    },
  });
})();
