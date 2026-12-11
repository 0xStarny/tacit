(() => {
  const root = document.querySelector('#build > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* a cover engraving per paper, Stripe Press fashion: the whitepaper a full rosette, Secret Sats an orange
     medallion under tint, the specification a column of woven bands, the audits a lattice of lenses */
  const COVER = `
uniform float uK;
void main() {
  vec2 p = start(1.);
  vec2 sz = uV, c = sz * .5;
  vec4 col = vec4(0.);
  float R = min(sz.x, sz.y) * .42;
  if (uK < .5) {
    vec2 q = p - c;
    float l = band(q, R * .78, R * .2, 7., 3., uT * .2, 1.1);
    l = max(l, band(q, R * .4, R * .14, 11., 2., -uT * .25, 1.));
    l = max(l, .7 * stroke(length(q) - R, 1.));
    col = over(col, INK(.95 * l));
    col = over(col, SIG(.8 * rose(q, 10., 5., .2, uT * .1, 1.) * fill(length(q) - R * .2)));
  } else if (uK < 1.5) {
    col = DIM(.55 * tint(p, 16., 6., 60., uT * .3, 1.));
    vec2 q = p - c;
    col *= 1. - fill(length(q) - R * .95);
    float l = band(q, R * .66, R * .26, 6., 3., uT * .3, 1.2);
    l = max(l, stroke(length(q) - R * .95, 1.2));
    col = over(col, SIG(l));
  } else if (uK < 2.5) {
    float row = 38.;
    float y = mod(p.y, row) - row * .5, idx = floor(p.y / row);
    float l = wave(vec2(p.x, y), vec2(1., 0.), vec2(0., 1.), row * .36, 70. + idx * 6., 2., uT * .4 + idx, 1.1);
    float mine = step(abs(idx - floor(sz.y / row * .5)), .5);
    col = over(col, mix(INK(.9), SIG(1.), mine) * l);
  } else {
    float l = tint(p - c, 26., 11., 80., uT * .2, 1.2);
    dX = dX.yx; dY = dY.yx;
    l = max(l, .6 * tint((p - c).yx, 40., 9., 100., -uT * .2, 1.));
    dX = dX.yx; dY = dY.yx;
    col = over(col, INK(.85 * l));
    vec2 q = p - c;
    col *= 1. - fill(length(q) - R * .5);
    col = over(col, SIG(stroke(length(q) - R * .5, 1.2)));
    col = over(col, SIG(.9 * band(q, R * .3, R * .12, 8., 2., uT * .3, 1.)));
  }
  float fr = sdBox(p, c, c - 10., 6.);
  col *= fill(fr);
  col = over(col, DIM(.7 * stroke(fr, 1.)));
  o = col;
}`;

  root.querySelectorAll('.bd-art').forEach((el) => {
    const k = +el.dataset.kind;
    const pl = D2.plate(el, { frag: COVER, weight: 1.5, anim: false, fps: 20, size: 7, u: { uK: k }, still: 3 + k * 5, t0: 3 + k * 5 });
    // a cover turns slowly while it is pointed at
    const card = el.closest('.bd-p');
    if (D2.reduce || !card) return;
    card.addEventListener('pointerenter', () => { pl.o.anim = true; pl.kick(); pl.redraw(); });
    card.addEventListener('pointerleave', () => { pl.o.anim = false; });
  });
})();
