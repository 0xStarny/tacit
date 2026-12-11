(() => {
  const root = document.querySelector('#hero > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* the note's engraving: a woven border with a rosette in each corner, and two guilloché rings linked like chain
     links, Bitcoin in orange over Ethereum at the top crossing and under it at the bottom one */
  const NOTE = `
vec4 layer(vec4 col, float sd, float ln, vec4 ink) { col *= 1. - fill(sd - 4.); return over(col, ink * ln); }
vec2 link(vec2 q, float r0, float a, float k, float ph) {
  float r = length(q);
  float ln = band(q, r0, a, k, 4., ph, 1.7);
  ln = max(ln, .7 * stroke(r - (r0 - a - 5.), 1.));
  ln = max(ln, .7 * stroke(r - (r0 + a + 5.), 1.));
  return vec2(ln, abs(r - r0) - (a + 6.));
}
void main() {
  vec2 p = start(2.5);
  vec2 sz = uV;
  float f = clamp(min(sz.x, sz.y) / 440., .7, 1.3);
  vec4 col = vec4(0.);
  float bc = 24. * f, bA = 13. * f, cR = 22. * f;
  float ex = min(p.x, sz.x - p.x), ey = min(p.y, sz.y - p.y);
  vec2 cn = vec2(p.x < sz.x * .5 ? bc : sz.x - bc, p.y < sz.y * .5 ? bc : sz.y - bc);
  float dc = length(p - cn);
  if (min(ex, ey) < bc + bA + 2.) {
    float fr;
    if (ex < ey) fr = wave(vec2(p.y, ex - bc), vec2(0., 1.), vec2(p.x < sz.x * .5 ? 1. : -1., 0.), bA, 64. * f, 2., uT * .35, 1.);
    else fr = wave(vec2(p.x, ey - bc), vec2(1., 0.), vec2(0., p.y < sz.y * .5 ? 1. : -1.), bA, 64. * f, 2., uT * .35, 1.);
    col = over(col, DIM(.9 * fr * smoothstep(cR + 2., cR + 7., dc)));
  }
  if (dc < cR + 2.) {
    vec2 q = p - cn;
    float md = max(band(q, cR * .55, cR * .4, 5., 2., uT * .6, 1.), stroke(length(q) - cR, 1.));
    col = over(col, SIG(md));
  }
  float inner = sdBox(p, sz * .5, sz * .5 - (bc + bA + 8. * f), 6.);
  if (inner < 0.) {
    vec2 c = sz * .5;
    float r0 = min(sz.x * .21, sz.y * .3);
    float dx = r0 * .64, a = r0 * .2;
    vec2 cA = c - vec2(dx, 0.), cB = c + vec2(dx, 0.);
    if (false) col = over(col, DIM(.3 * tint(p - c, 26. * f, 8. * f, 90. * f, uT * .05, .8) * fill(-inner - 10.)));
    float ri = r0 - a - 12.;
    float eA = rose(p - cA, 24. * f, 9., .14, uT * .08, .9) * fill(length(p - cA) - ri);
    float eB = rose(p - cB, 24. * f, 12., .14, -uT * .08, .9) * fill(length(p - cB) - ri);
    col *= 1. - fill(length(p - cA) - ri - 2.) * .9;
    col *= 1. - fill(length(p - cB) - ri - 2.) * .9;
    col = over(col, SIG(.45 * eA));
    col = over(col, DIM(.6 * eB));
    vec2 A = link(p - cA, r0, a, 9., uT * .18);
    vec2 B = link(p - cB, r0, a, 12., -uT * .15);
    if (p.y < c.y) { col = layer(col, B.y, B.x, INK(.95)); col = layer(col, A.y, A.x, SIG(1.)); }
    else { col = layer(col, A.y, A.x, SIG(1.)); col = layer(col, B.y, B.x, INK(.95)); }
  }
  col = over(col, INK(rim(2.2)));
  o = col;
}`;

  /* the seal: security tint over the amount, two crossing families of waves, never a digit */
  const SEAL = `
void main() {
  vec2 p = start(2.2);
  float c = tint(p + vec2(uT * 6., 0.), 12., 6., 42., 0., 1.);
  dX = dX.yx; dY = dY.yx;
  float c2 = tint(p.yx + vec2(uT * 3., 0.), 18., 5., 60., 1.3, .8);
  dX = dX.yx; dY = dY.yx;
  vec4 col = DIM(.55 * c2);
  col = over(col, INK(.9 * c));
  col = over(col, INK(rim(2.)));
  o = col;
}`;

  const art = root.querySelector('.hn-art');
  const seal = root.querySelector('.hn-seal');
  const big = (W) => (W < 520 ? 6 : 7);
  if (art) D2.plate(art, { frag: NOTE, anim: true, fps: 24, size: big, loupe: (p) => Math.round(Math.min(p.W, p.H) * 0.2) });
  if (seal) D2.plate(seal, { frag: SEAL, weight: 1.6, anim: true, fps: 12, size: 7, loupe: 34 });
})();
