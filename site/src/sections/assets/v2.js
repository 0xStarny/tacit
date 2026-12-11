(() => {
  const root = document.querySelector('#assets > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root) return;

  /* four notes of one series, fanned; each has its own medallion (lobes 5, 7, 9, 11) and a sealed amount.
     Layers come back to front: uL = (x, y, angle, strength), uK = which note each layer is. */
  const STACK = `
uniform vec4 uL0; uniform vec4 uL1; uniform vec4 uL2; uniform vec4 uL3; uniform vec4 uK;
uniform vec2 uN;
vec4 note(vec4 col, vec2 p, vec4 L, float k) {
  vec2 d = p - L.xy;
  float c = cos(L.z), s = sin(L.z);
  vec2 q = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  vec2 dx0 = dX, dy0 = dY;
  dX = vec2(c * dX.x + s * dX.y, -s * dX.x + c * dX.y);
  dY = vec2(c * dY.x + s * dY.y, -s * dY.x + c * dY.y);
  float w = uN.x * .5, h = uN.y * .5;
  float sd = sdBox(q, vec2(0.), vec2(w, h), 12.);
  if (sd > 6.) { dX = dx0; dY = dy0; return col; }
  col *= 1. - fill(sd - 3.);
  bool orange = k < .5 || (k > 1.5 && k < 2.5);
  float ln = .8 * stroke(sd, 1.2);
  ln = max(ln, .55 * stroke(sd + 10., 1.));
  float edge = wave(vec2(q.x, abs(q.y) - (h - 21.)), vec2(1., 0.), vec2(0., 1.), 6., 46., 2., uT * .3 + k, 1.);
  ln = max(ln, .7 * edge * step(abs(q.x), w - 16.));
  vec2 mc = q - vec2(-w * .42, 0.);
  float mr = h * .56;
  float med = band(mc, mr * .72, mr * .26, 5. + 2. * k, 3., uT * .25 * (mod(k, 2.) * 2. - 1.), 1.1);
  med = max(med, .7 * stroke(length(mc) - mr, 1.));
  med = max(med, .5 * rose(mc, 13., 5. + 2. * k, .16, uT * .1, .9) * fill(length(mc) - mr * .4));
  vec2 sc = q - vec2(w * .34, h * .18);
  float sb = sdBox(sc, vec2(0.), vec2(w * .26, h * .22), 6.);
  float seal = tint(sc + vec2(uT * 5., 0.), 10., 4., 34., 0., 1.) * fill(sb);
  seal = max(seal, .6 * stroke(sb, 1.));
  float tx = .5 * stroke(q.y - (-h * .3), 1.) * step(abs(q.x - w * .34), w * .26);
  vec4 ink = orange ? SIG(1.) : INK(.95);
  col = over(col, DIM(L.w * ln));
  col = over(col, ink * (L.w * med));
  col = over(col, INK(L.w * .9 * max(seal, tx)));
  dX = dx0; dY = dy0;
  return col;
}
void main() {
  vec2 p = start(1.);
  vec4 col = vec4(0.);
  col = note(col, p, uL0, uK.x);
  col = note(col, p, uL1, uK.y);
  col = note(col, p, uL2, uK.z);
  col = note(col, p, uL3, uK.w);
  o = col;
}`;

  const stackEl = root.querySelector('.as-stack');
  const tabs = [...root.querySelectorAll('.seg button')];
  const panels = [...root.querySelectorAll('.as-p')];
  let front = 0;
  // each note's place, eased toward its slot
  const cur = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, a: 0, s: 0 }));
  let W = 0, H = 0, placed = false;
  function slots() {
    // slot 0 is the front; the others fan behind, up and to the right
    const nw = Math.min(W * 0.74, H * 1.3), nh = nw * 0.52;
    const out = [];
    for (let i = 0; i < 4; i++) {
      const order = (i - front + 4) % 4;
      out[i] = { x: W * 0.5 + (order * W * 0.035) - W * 0.04, y: H * 0.58 - order * nh * 0.2, a: -0.05 + order * 0.07, s: order === 0 ? 1 : 0.42 - order * 0.06, order };
    }
    return { out, nw, nh };
  }
  let plate = null;
  function apply() {
    if (!plate) return;
    const { out, nw, nh } = slots();
    const layers = [0, 1, 2, 3].sort((a, b) => out[b].order - out[a].order);
    plate.u.uN = [nw, nh];
    layers.forEach((i, n) => { const c = cur[i]; plate.u['uL' + n] = [c.x, c.y, c.a, c.s]; });
    plate.u.uK = layers;
  }
  function before() {
    if (!W) return false;
    const { out } = slots();
    let moving = false;
    cur.forEach((c, i) => {
      const t = out[i];
      if (!placed || D2.reduce) Object.assign(c, { x: t.x, y: t.y, a: t.a, s: t.s });
      else for (const k of ['x', 'y', 'a', 's']) { const n = c[k] + (t[k] - c[k]) * 0.14; if (Math.abs(t[k] - n) > (k === 'x' || k === 'y' ? 0.2 : 0.001)) { c[k] = n; moving = true; } else c[k] = t[k]; }
    });
    placed = true;
    apply();
    if (moving) plate.dirty = true;
    return moving;
  }
  if (D2 && stackEl) plate = D2.plate(stackEl, { frag: STACK, weight: 1.7, anim: true, fps: 20, size: (w) => (w < 520 ? 7 : 8), u: { uN: [1, 1], uK: [0, 1, 2, 3], uL0: [0, 0, 0, 0], uL1: [0, 0, 0, 0], uL2: [0, 0, 0, 0], uL3: [0, 0, 0, 0] }, layout: (p) => { W = p.W; H = p.H; placed = false; before(); }, before });

  function pick(k) {
    front = k;
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === k)));
    panels.forEach((p) => (p.hidden = +p.dataset.k !== k));
    if (plate) plate.redraw();
  }
  tabs.forEach((b) => b.addEventListener('click', () => pick(+b.dataset.k)));
  if (stackEl) stackEl.addEventListener('click', () => pick((front + 1) % 4));
})();
