(() => {
  const root = document.querySelector('#verify > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root || !D2) return;

  /* a latent image: the whole window is one family of engraved lines; inside the Tacit mark the same lines are
     shifted and thickened by the tilt, so the ring and its t appear only when the note is tilted */
  const LATENT = `
uniform float uTilt;
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
void main() {
  vec2 p = start(1.);
  vec2 sz = uV, c = sz * .5;
  float s = min(sz.x, sz.y) * .78 / 32.;
  vec2 m = (p - c) / s + 16.;
  float ring = abs(length(m - 16.) - 13.) - 1.6;
  float tee = min(min(seg(m, vec2(17.5, 7.), vec2(13., 22.5)), min(seg(m, vec2(13., 22.5), vec2(14., 24.2)), seg(m, vec2(14., 24.2), vec2(18., 24.)))), seg(m, vec2(10., 11.), vec2(21., 11.))) - 1.6;
  float inR = fill(ring * s), inT = fill(tee * s);
  float tl = abs(uTilt);
  float sp = 9.;
  float shift = (inR + inT) * uTilt * .5;
  float ln = iso(p.y / sp + shift + .03 * sin(p.x * .02 + uT * .2) * 0., vec2(0., 1. / sp), 1.1 + 1.6 * tl * (inR + inT));
  float fade = smoothstep(0., 30., min(min(p.x, sz.x - p.x), min(p.y, sz.y - p.y)));
  vec4 col = DIM(.8 * ln * fade * (1. - inT * tl));
  col = over(col, INK(.95 * ln * inR * tl));
  col = over(col, SIG(ln * inT * tl));
  o = col;
}`;

  const art = root.querySelector('.vf-art');
  if (!art) return;
  let tilt = D2.reduce ? 0.8 : 0, aim = null;
  const plate = D2.plate(art, { frag: LATENT, anim: !D2.reduce, fps: 24, size: (W) => (W < 520 ? 7 : 8), u: { uTilt: tilt }, still: 0, before(p, now) {
    if (D2.reduce) return false;
    const goal = aim === null ? Math.sin(now / 2600) * 0.9 : aim;
    tilt += (goal - tilt) * 0.12;
    p.u.uTilt = tilt;
    return true;
  } });
  if (D2.reduce) return;
  art.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = art.getBoundingClientRect();
    aim = ((e.clientX - r.left) / r.width - 0.5) * 2.2;
    aim = Math.max(-1, Math.min(1, aim));
  });
  art.addEventListener('pointerleave', () => { aim = null; });
  plate.kick();
})();
