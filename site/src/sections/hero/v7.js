/* Hero v7: a slow, sparse mesh of light drawn in characters in the panel's right column, with one orange note
   crossing it from the Bitcoin side to the Ethereum side (the only orange). No words ever sit on it. Its edge
   toward the copy thins out, so the field reads as bleeding off the panel's corner. Half the earlier speed. */
(() => {
  const root = document.querySelector('#hero > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const host = root.querySelector('.z7h-art');
  let img = null;

  const lights = [
    { x: .34, y: .26, ax: .16, ay: .12, w: .21, s: .9, r: .40, k: 1 },
    { x: .70, y: .18, ax: .18, ay: .10, w: .13, s: 1.7, r: .32, k: .9 },
    { x: .80, y: .62, ax: .12, ay: .18, w: .17, s: 3.1, r: .38, k: 1 },
    { x: .40, y: .74, ax: .20, ay: .10, w: .11, s: 4.4, r: .34, k: .8 },
  ];
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  Z7.art(host, {
    section: 'hero', res: 'cell', fps: 12, pointer: true,
    size: (W) => (W > 900 ? 14 : W > 500 ? 12 : 11),
    resize: (S) => { img = S.sx.createImageData(S.cols, S.rows); },
    draw(S, t0) {
      const t = t0 * 0.45;
      if (!img || img.width !== S.cols || img.height !== S.rows) img = S.sx.createImageData(S.cols, S.rows);
      const d = img.data, C = S.cols, R = S.rows, asp = S.H / S.W;
      const phone = S.W > S.H * 1.6;
      const px = S.ptr ? S.ptr.x - .5 : 0, py = S.ptr ? S.ptr.y - .5 : 0;
      const L = lights.map((l) => ({ x: l.x + l.ax * Math.sin(t * l.w + l.s) + px * .05, y: l.y + l.ay * Math.cos(t * l.w * 1.3 + l.s) + py * .05, r2: l.r * l.r, k: l.k }));
      /* the note: crosses left to right about every 30 seconds along a gentle wave */
      const ph = (t / 14) % 1, nx = -0.1 + ph * 1.2, ny = .42 + .14 * Math.sin(ph * Math.PI * 2 + 1);
      for (let r = 0; r < R; r++) {
        const y = r / R;
        /* thin out toward the bottom edge (desktop) or the headline below (phone) */
        const fy = 1 - smooth(phone ? .62 : .82, 1, y);
        for (let c = 0; c < C; c++) {
          const x = c / C, i = (r * C + c) * 4;
          const fx = phone ? 1 : smooth(0, .16, x);
          let v = 0;
          for (const l of L) { const dx = x - l.x, dy = (y - l.y) * asp; v += l.k * Math.exp(-(dx * dx + dy * dy) / l.r2 * 2.2); }
          const band = 0.5 + 0.5 * Math.sin((x * 9 + y * 5) + v * 6 - t * .35);
          v = Math.min(1, v * (0.5 + 0.55 * band)) * fx * fy;
          const ndx = (x - nx), ndy = (y - ny) * asp;
          const trail = ndx < 0 && ndx > -0.32 ? Math.exp(-(ndy * ndy) / 0.00035) * (1 + ndx / 0.32) : 0;
          const head = Math.exp(-(ndx * ndx + ndy * ndy) / 0.0007);
          const o = Math.max(head, trail * .8) * Math.min(fx * 1.4, 1) * fy;
          if (o > 0.18) { d[i] = 247; d[i + 1] = 147; d[i + 2] = 26; d[i + 3] = Math.min(255, 90 + o * 120); }
          else { const vv = Math.pow(v, 1.5), g = 140 + vv * 80; d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = v < 0.14 ? 0 : vv * 120; }
        }
      }
      S.sx.putImageData(img, 0, 0);
      return true;
    },
  });
})();
