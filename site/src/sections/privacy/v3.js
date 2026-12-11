/* Privacy, direction 3: the note taken apart. Front plate (the asset, public), a sealed middle (the amount), back plate
   (the commitment). Scrolling lights the sealed layer, then the public plates, then closes the note again. */
(() => {
  const root = document.querySelector('#privacy > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, smooth, lerp, clamp } = D3N;
  const seg = root.querySelectorAll('[data-p3]');
  let shown = -1;
  D3N.scene({
    key: 'privacy', root,
    draw(c) {
      const s = c.s;
      const open = smooth(0, 0.35, c.f / 1.2) * (1 - smooth(1.45, 2, s));
      const hid = clamp(1 - s), pub = clamp(1 - Math.abs(s - 1)), whole = clamp(s - 1);
      c.cam([0, 0.35, c.fit(2.05, 0.95)], [0, 0, 0]);
      const spin = c.reduce ? 0 : Math.sin(c.t * 0.35) * 0.16;
      const base = M.of(M.RY(-1.08 + spin), M.RX(0.2), M.S(0.86));
      const gap = 1.3 * open;
      const plate = (z, o) => c.coin(M.of(base, M.T(0, 0, z), M.S(1, 1, 0.42)), o);
      const dimP = lerp(0.3, 1, Math.max(pub, whole)), dimS = lerp(0.3, 1, Math.max(hid, whole));
      plate(-gap, { front: 'seal', back: 'curve', a: dimP, gain: 0.95 });
      plate(0, { front: 'seal', back: 'seal', a: dimS });
      plate(gap, { front: 'tac', back: 'seal', a: dimP });
      if (gap > 0.05) {
        const seg = [];
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + 0.4, x = Math.cos(a), y = Math.sin(a);
          seg.push(x, y, -gap, x, y, gap);
        }
        c.lines(seg, { a: 0.32 * open, w: 0.55 }, base);
      }
    },
    after(c, v) {
      if (v.kind !== 'stage') return;
      const k = Math.round(c.s);
      if (k === shown) return;
      shown = k;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.p3 === k)));
    },
  });
})();
