/* Build, direction 3: the note cut open. A plane sweeps across it with the scroll: on one side the struck metal, on the
   other its construction lines, the way the spec describes it. */
(() => {
  const root = document.querySelector('#build > .v[data-v="3"]');
  if (!root || !window.D3N) return;
  const { M, lerp, smooth } = D3N;
  D3N.scene({
    key: 'build', root,
    draw(c) {
      c.cam([0, 0.25, c.fit(1.15, 0.86)], [0, 0, 0]);
      const cut = lerp(0.75, -0.75, smooth(0.2, 1.8, c.f));
      const yaw = -0.6 + (c.reduce ? 0 : Math.sin(c.t * 0.3) * 0.25);
      const m = M.of(M.RY(yaw), M.RX(0.18), M.RZ(0.1));
      c.coin(m, { clipO: [-1, 0, 0, cut], cut: 0.5 });
      c.wire(m, { a: 0.55, w: 0.5 }, (x0, x1) => Math.max(x0, x1) > cut);
      c.lines([cut, -1.15, 0, cut, 1.15, 0], { a: 0.7, w: 0.6 }, m);
    },
  });
})();
