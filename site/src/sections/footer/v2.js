(() => {
  const root = document.querySelector('#footer > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* the border of a note, edge to edge: two woven bands, an orange rosette every so often like a corner piece */
  const EDGE = `
void main() {
  vec2 p = start(1.);
  vec2 sz = uV;
  float cy = sz.y * .5, a = sz.y * .3;
  vec4 col = vec4(0.);
  float l = wave(vec2(p.x, p.y - cy), vec2(1., 0.), vec2(0., 1.), a, 120., 3., uT * .25, 1.1);
  float step_ = 360., cx = (floor(p.x / step_) + .5) * step_;
  vec2 q = p - vec2(cx, cy);
  float r = sz.y * .44;
  float knock = fill(length(q) - r - 4.);
  col = over(col, DIM(.9 * l * (1. - knock)));
  col = over(col, INK(.7 * stroke(abs(p.y - cy) - a - 6., 1.) * (1. - knock)));
  float m = max(band(q, r * .6, r * .36, 6., 2., uT * .4, 1.1), stroke(length(q) - r, 1.1));
  col = over(col, SIG(m));
  o = col;
}`;
  const band = root.querySelector('.ft-band');
  if (band) D2.plate(band, { frag: EDGE, weight: 1.6, anim: true, fps: 16, size: 7 });
})();
