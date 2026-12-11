/* Product, direction 3: one note, three places. On Bitcoin the note is struck (a die comes down and the relief rises);
   in the pool it trades places with a tETH note; on the Tacit chain it joins a row of payments on one block. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, smooth, lerp, clamp } = D3N;
  const tabs = root.querySelectorAll('[data-a3]');
  const cap = root.querySelector('[data-a3-cap]');
  const CAPS = [
    'Struck on Bitcoin: the asset is public, the amount is sealed.',
    'In the pool, a TAC note and a tETH note trade places. Neither size shows.',
    'On the Tacit chain, payments ride one block and one proof.',
  ];
  const w = (s, k) => clamp(1 - Math.abs(s - k) * 1.6);
  let shown = -1;
  D3N.scene({
    key: 'actions', root,
    draw(c) {
      const s = c.s, t = c.t;
      c.cam([0, 0.35, c.fit(1.75, 0.92)], [0, 0, 0]);
      /* issue: a die strikes every few seconds */
      const w0 = w(s, 0);
      if (w0 > 0.01) {
        const ph = c.reduce ? 0.9 : (t % 3.2) / 3.2;
        const hit = smooth(0.38, 0.46, ph) * (1 - smooth(0.6, 0.9, ph));
        const emboss = c.reduce ? 1 : lerp(0.25, 1, smooth(0.42, 0.5, ph)) * (1 - smooth(0.94, 1, ph) * 0.75);
        c.coin(M.of(M.T(0, -0.15, 0), M.RX(-0.18), M.RY(-0.35), M.S(0.9)), { a: w0, emboss, ink: emboss });
        const dy = lerp(1.9, 1.02, hit);
        c.box(M.of(M.T(0, -0.15 + dy * 0.9, -0.05), M.RX(-0.18), M.S(1.3, 0.5, 1.3)), { a: w0 * 0.7, gain: 0.8 });
      }
      /* swap: two notes orbit and trade places */
      const w1 = w(s, 1);
      if (w1 > 0.01) {
        const a = (c.reduce ? 0.6 : t * 0.45) % Math.PI;
        const turn = smooth(0.15, 0.85, a / Math.PI) * Math.PI;
        for (const [k, face] of [[0, 'tac'], [1, 'teth']]) {
          const ang = turn + k * Math.PI;
          const x = Math.cos(ang) * 0.98, z = Math.sin(ang) * 0.7;
          c.coin(M.of(M.T(x, 0, z), M.RY(-0.55 + ang * 0.15), M.RX(0.12), M.S(0.78)), { front: face, a: w1 });
        }
      }
      /* the Tacit chain: a block with a row of payments and one proof over them */
      const w2 = w(s, 2);
      if (w2 > 0.01) {
        const base = M.of(M.RX(0.32), M.RY(-0.5));
        c.box(M.of(base, M.T(0, -0.55, 0), M.S(2.7, 0.32, 1.1)), { a: w2, gain: 0.75 });
        const n = 6, slide = c.reduce ? 0 : (t * 0.35) % 1;
        for (let i = 0; i < n; i++) {
          const x = -1.1 + (i + slide) * (2.2 / n);
          const edge = smooth(-1.25, -0.95, x) * (1 - smooth(0.95, 1.25, x));
          c.coin(M.of(base, M.T(x, -0.03, 0), M.RY(0.5), M.S(0.33)), { a: w2 * edge });
        }
        c.lines([-1.3, 0.55, 0, 1.3, 0.55, 0], { a: 0.5 * w2, w: 0.7 }, base);
      }
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = Math.round(c.s);
      if (k === shown) return;
      shown = k;
      tabs.forEach((a) => { if (+a.dataset.a3 === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (cap) cap.textContent = CAPS[k];
    },
  });
})();
