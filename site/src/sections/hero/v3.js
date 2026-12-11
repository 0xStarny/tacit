/* Hero, direction 3: the note above the line (Bitcoin) and its reflection below (Ethereum). Scrolling to the second
   step sends the note through the line: the bright one is now on Ethereum, turned to its secp256k1 side. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, smooth, lerp } = D3N;
  const seg = root.querySelectorAll('[data-chain]');
  const home = root.querySelector('[data-h3-home]');
  let shown = -1;
  D3N.scene({
    key: 'hero', root, pointer: true,
    draw(c) {
      const e = smooth(0.2, 0.8, c.s);
      c.cam([0, 0, c.fit(2.12, 1.02)], [0, 0, 0]);
      const Y = 1.07, y = lerp(Y, -Y, e);
      const yaw = -0.72 + Math.sin(c.t * 0.5) * 0.32 + c.px * 0.35 + e * Math.PI;
      const pitch = 0.08 * Math.sin(c.t * 0.37) + c.py * 0.16;
      const note = M.of(M.T(0, y, 0), M.RY(yaw), M.RX(pitch), M.RZ(-0.06));
      const twin = M.mul(M.S(1, -1, 1), note);
      const top = lerp(1, 0.34, e), bot = lerp(0.34, 1, e);
      const meet = 1 - 0.9 * Math.exp(-(((e - 0.5) / 0.1) ** 2));
      const up = [0, 1, 0, 0], down = [0, -1, 0, 0];
      c.coin(note, { clipW: up, a: top });
      c.coin(note, { clipW: down, a: bot });
      c.coin(twin, { clipW: up, a: top * meet });
      c.coin(twin, { clipW: down, a: bot * meet });
      c.lines([-9, 0, 0, 9, 0, 0], { a: 0.45, w: 0.8 });
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = c.s > 0.5 ? 1 : 0;
      if (k === shown) return;
      shown = k;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.chain === k)));
      if (home) home.textContent = k ? 'On Ethereum, reflected on Bitcoin' : 'On Bitcoin, reflected on Ethereum';
    },
  });
})();
