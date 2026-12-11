/* Assets, direction 6: the four marks, drawn in characters, ride a rail across the top of the panel. Picking a tab
   slides its mark to the middle at full size; the others wait smaller at the sides. Only the visitor switches. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#assets > .v[data-v="6"]');
  if (!D || !root) return;
  const IDS = ['tac', 'teth', 'cbtc', 'cusd'];
  let pos = 0, goal = 0;
  const art = D.art(root.querySelector('.s6-art'), (x, W, H, t) => {
    pos += (goal - pos) * (art && art.reduce ? 1 : 0.06);
    const S = Math.min(H * 0.86, 300), step = Math.min(W * 0.3, S * 1.5);
    IDS.forEach((id, i) => {
      const c = D.icon(id, () => art && art.redraw());
      if (!c) return;
      const d = i - pos, ad = Math.abs(d);
      const s = S * (1 - Math.min(ad, 1.5) * 0.38) * (1 + 0.01 * Math.sin(t * 0.6 + i));
      const cx = W / 2 + d * step, cy = H / 2;
      if (cx + s / 2 < -10 || cx - s / 2 > W + 10) return;
      x.globalAlpha = Math.max(0.45, 1 - ad * 0.5);
      x.drawImage(c, cx - s / 2, cy - s / 2, s, s);
    });
    x.globalAlpha = 1;
  }, { size: 11, k: 2 });
  D.tabs(root.querySelector('.s6-seg'), [...root.querySelectorAll('.s6-p')], {
    area: root.querySelector('.s6-panel'),
    onpick: (i) => { goal = i; if (art) art.redraw(); },
  });
})();
