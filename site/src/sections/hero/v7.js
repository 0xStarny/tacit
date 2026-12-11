/* Hero v7: a slow mesh of light drawn in characters across the panel, with one orange note crossing it from the
   Bitcoin side to the Ethereum side. Cells under the headline, the figures and the buttons stay empty. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const panel = root.querySelector('.z7h-panel');
  const host = root.querySelector('.z7h-art');
  const clears = [...root.querySelectorAll('[data-z7-clear]')];
  let img = null, holes = [];

  const lights = [
    { x: .18, y: .30, ax: .14, ay: .16, w: .21, s: .9, r: .34, k: 1 },
    { x: .55, y: .22, ax: .20, ay: .12, w: .13, s: 1.7, r: .30, k: .9 },
    { x: .82, y: .48, ax: .12, ay: .22, w: .17, s: 3.1, r: .36, k: 1 },
    { x: .66, y: .80, ax: .22, ay: .10, w: .11, s: 4.4, r: .26, k: .7 },
  ];

  function place(S) {
    const pr = panel.getBoundingClientRect(), m = S.m, pad = 28;
    holes = clears.map((el) => {
      const r = el.getBoundingClientRect();
      return [Math.floor((r.left - pr.left - pad) / m.w), Math.floor((r.top - pr.top - pad) / m.h), Math.ceil((r.right - pr.left + pad) / m.w), S.rows + 1];
    });
    /* the copy block clears everything to its left down to the bottom, so the art reads as one L */
    if (holes[0]) holes[0][0] = -1;
    if (holes[1]) { holes[1][0] = -1; holes[1][2] = S.cols + 1; }
    img = S.sx.createImageData(S.cols, S.rows);
  }

  Z7.art(host, {
    section: 'hero', res: 'cell', fps: 20, pointer: true,
    size: (W) => (W > 1700 ? 14 : W > 900 ? 12 : 11),
    resize: place,
    draw(S, t) {
      if (!img || img.width !== S.cols || img.height !== S.rows) place(S);
      const d = img.data, C = S.cols, R = S.rows;
      /* on a phone the drawing only has the strip above the headline: fit the field to that strip */
      const YR = S.W < 760 && holes[0] ? Math.max(4, holes[0][1]) : R, asp = (YR * S.m.h) / S.W;
      const px = S.ptr ? S.ptr.x - .5 : 0, py = S.ptr ? S.ptr.y - .5 : 0;
      const L = lights.map((l) => ({ x: l.x + l.ax * Math.sin(t * l.w + l.s) + px * .05, y: l.y + l.ay * Math.cos(t * l.w * 1.3 + l.s) + py * .05, r2: l.r * l.r, k: l.k }));
      /* the note: crosses left to right every 14 seconds along a gentle wave */
      const ph = (t / 14) % 1, nx = -0.1 + ph * 1.2, ny = .38 + .12 * Math.sin(ph * Math.PI * 2 + 1);
      for (let r = 0; r < R; r++) {
        const y = r / YR;
        for (let c = 0; c < C; c++) {
          const x = c / C, i = (r * C + c) * 4;
          let v = 0;
          for (const l of L) { const dx = x - l.x, dy = (y - l.y) * asp; v += l.k * Math.exp(-(dx * dx + dy * dy) / l.r2 * 2.2); }
          const band = 0.5 + 0.5 * Math.sin((x * 9 + y * 5) + v * 6 - t * .35);
          v = Math.min(1, v * (0.5 + 0.55 * band));
          const ndx = (x - nx), ndy = (y - ny) * asp;
          const trail = ndx < 0 && ndx > -0.28 ? Math.exp(-(ndy * ndy) / 0.0009) * (1 + ndx / 0.28) : 0;
          const head = Math.exp(-(ndx * ndx + ndy * ndy) / 0.0012);
          const o = Math.max(head, trail * .8);
          if (o > 0.18) { d[i] = 247; d[i + 1] = 147; d[i + 2] = 26; d[i + 3] = Math.min(255, 120 + o * 160); }
          else { const vv = Math.pow(v, 1.35), g = 150 + vv * 90; d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = v < 0.08 ? 0 : vv * 190; }
        }
      }
      for (const [x0, y0, x1, y1] of holes) {
        for (let r = Math.max(0, y0); r < Math.min(R, y1); r++) for (let c = Math.max(0, x0); c < Math.min(C, x1); c++) d[(r * C + c) * 4 + 3] = 0;
      }
      S.sx.putImageData(img, 0, 0);
      return true;
    },
  });
})();
