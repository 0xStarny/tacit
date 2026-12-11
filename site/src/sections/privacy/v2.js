(() => {
  const root = document.querySelector('#privacy > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* the inside of a security envelope: three families of waves crossing, printed still;
     the window (uWin) is cut out with a clean margin, and the pointer tilts the print a little */
  const ENV = `
uniform vec4 uWin;
uniform vec2 uTilt;
void main() {
  vec2 p = start(1.);
  vec2 t = uTilt * 8.;
  float a = tint(p + t, 15., 7., 64., 0., 1.);
  float b = tint(p - t * .6 + vec2(17., 5.), 23., 10., 96., 2., .9);
  dX = dX.yx; dY = dY.yx;
  float c = tint(p.yx + t.yx * .4, 38., 9., 120., 1., .9);
  dX = dX.yx; dY = dY.yx;
  vec4 col = DIM(.4 * b);
  col = over(col, DIM(.3 * c));
  col = over(col, DIM(.7 * a));
  float sd = sdBox(p, uWin.xy + uWin.zw * .5, uWin.zw * .5, 20.);
  col *= 1. - fill(sd - 14.);
  col = over(col, INK(.8 * stroke(sd - 7., 1.)));
  o = col;
}`;

  const tintEl = root.querySelector('.pv-tint'), win = root.querySelector('.pv-window');
  if (!tintEl || !win) return;
  let tilt = [0, 0], aim = [0, 0];
  const layout = (p) => {
    const a = tintEl.getBoundingClientRect(), b = win.getBoundingClientRect();
    p.u.uWin = [b.left - a.left, b.top - a.top, b.width, b.height];
  };
  const plate = D2.plate(tintEl, { frag: ENV, weight: .8, size: (W) => (W < 520 ? 7 : 8), u: { uWin: [0, 0, 0, 0], uTilt: [0, 0] }, layout, before() {
    const nx = tilt[0] + (aim[0] - tilt[0]) * 0.15, ny = tilt[1] + (aim[1] - tilt[1]) * 0.15;
    const moving = Math.abs(nx - aim[0]) + Math.abs(ny - aim[1]) > 0.002;
    tilt = moving ? [nx, ny] : aim.slice();
    if (moving || plate.u.uTilt[0] !== tilt[0] || plate.u.uTilt[1] !== tilt[1]) { plate.u.uTilt = tilt; plate.dirty = true; }
    return moving;
  } });
  if (D2.reduce) return;
  const env = root.querySelector('.pv-env');
  env.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = env.getBoundingClientRect();
    aim = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
    plate.kick();
  });
  env.addEventListener('pointerleave', () => { aim = [0, 0]; plate.kick(); });
  new ResizeObserver(() => { layout(plate); plate.redraw(); }).observe(win);
})();
