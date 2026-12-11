(() => {
  const root = document.querySelector('#how > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root) return;

  /* see-through register: the left half of a rosette is printed on the Bitcoin side (orange), the right half on the
     Ethereum side (ink). Apart, each half is only half a figure; in register the lines run on across the seam. */
  const REG = `
uniform float uSep;
uniform vec2 uLit;
uniform float uSw;
float rosette(vec2 q, float R) {
  float l = band(q, R * .8, R * .17, 8., 3., uT * .2, 1.1);
  l = max(l, band(q, R * .46, R * .12, 12., 2., -uT * .25, 1.1));
  l = max(l, .8 * stroke(length(q) - R, 1.1));
  l = max(l, .6 * stroke(length(q) - R * .6, 1.));
  l = max(l, .55 * rose(q, 12., 6., .2, uT * .1, .9) * fill(length(q) - R * .3));
  return l;
}
void main() {
  vec2 p = start(1.);
  vec2 sz = uV, c = sz * .5;
  float R = min(sz.x * .36, sz.y * .4);
  vec4 col = vec4(0.);
  vec2 qL = p - (c - vec2(uSep, 0.)), qR = p - (c + vec2(uSep, 0.));
  float hl = rosette(qL, R) * fill(qL.x);
  float hr = rosette(qR, R) * fill(-qR.x);
  col = over(col, SIG(uLit.x * hl));
  col = over(col, INK(.95 * uLit.y * hr));
  float seam = .45 * (stroke(qL.x, 1.) + stroke(qR.x, 1.)) * step(abs(p.y - c.y), R * 1.08) * step(1.5, uSep);
  col = over(col, DIM(seam));
  if (uSw > -.5) {
    float x = mix(c.x - R * 1.1, c.x + R * 1.1, uSw);
    float sw = stroke(p.x - x, 2.) * step(abs(p.y - c.y), R * 1.12);
    col = over(col, SIG(sw));
  }
  float frm = .5 * wave(vec2(p.x, p.y - 22.), vec2(1., 0.), vec2(0., 1.), 9., 56., 2., uT * .3, 1.);
  frm = max(frm, .5 * wave(vec2(p.x, sz.y - 22. - p.y), vec2(1., 0.), vec2(0., -1.), 9., 56., 2., uT * .3, 1.));
  col = over(col, DIM(frm));
  o = col;
}`;

  const art = root.querySelector('.hw-art');
  const steps = [...root.querySelectorAll('.hw-s')];
  // per step: separation (fraction of the window), light of each half, sweep direction
  const STATE = [{ sep: 0.2, lit: [1, 0.3], sw: 0 }, { sep: 0, lit: [1, 1], sw: 1 }, { sep: 0, lit: [0.45, 1], sw: 0 }, { sep: 0, lit: [1, 1], sw: -1 }];
  let k = 0, since = performance.now(), auto = true, sep = 0.2, lit = [1, 0.3];
  const SPAN = 5200;
  let plate = null;
  function before(p, now) {
    if (auto && !D2.reduce && now - since > SPAN) set((k + 1) % 4, now);
    const s = STATE[k], e = D2.reduce ? 1 : 0.08;
    sep += (s.sep - sep) * e;
    lit = lit.map((v, i) => v + (s.lit[i] - v) * e);
    const ph = Math.min(1, (now - since) / 2600);
    p.u.uSep = sep * p.W;
    p.u.uLit = lit;
    p.u.uSw = s.sw === 0 || D2.reduce ? -1 : s.sw > 0 ? ph : 1 - ph;
    if (ph >= 1) p.u.uSw = -1;
    return !D2.reduce;
  }
  function set(n, now) {
    k = n; since = now || performance.now();
    steps.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === k)));
    if (plate) plate.redraw();
  }
  if (D2 && art) plate = D2.plate(art, { frag: REG, anim: true, weight: 1.7, fps: 24, size: (W) => (W < 520 ? 7 : 8), u: { uSep: 0, uLit: [1, 1], uSw: -1 }, before });
  steps.forEach((b) => b.addEventListener('click', () => { auto = false; set(+b.dataset.k); }));
})();
