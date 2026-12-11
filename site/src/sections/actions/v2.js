(() => {
  const root = document.querySelector('#actions > .v[data-v="2"]');
  const D2 = window.TacitD2;
  if (!root) return;

  /* one plate per place, blended by uW: Bitcoin a woven border in orange, the pool two crossing tints,
     the Tacit chain a row of linked rosettes (one block, one proof), between chains orange meeting ink */
  const BAND = `
uniform vec4 uW;
void main() {
  vec2 p = start(1.);
  vec2 sz = uV;
  float cy = sz.y * .5, a = sz.y * .34;
  vec4 col = vec4(0.);
  vec2 l = vec2(p.x, p.y - cy);
  float bw = wave(l, vec2(1., 0.), vec2(0., 1.), a, 150., 3., uT * .5, 1.2);
  col = over(col, SIG(uW.x * bw));
  float pl = tint(p - vec2(0., cy), 30., a * .55, 120., uT * .3, 1.1) * smoothstep(a * 1.05, a * .7, abs(p.y - cy));
  col = over(col, INK(uW.y * pl * .9));
  float step_ = sz.y * .9, cx = (floor(p.x / step_) + .5) * step_;
  vec2 q = p - vec2(cx, cy);
  float r0 = sz.y * .3;
  float ch = max(band(q, r0, r0 * .32, 6., 2., uT * .4 + floor(p.x / step_), 1.1), stroke(length(q) - r0 * 1.42, 1.));
  float idx = floor(p.x / step_);
  float mine = step(abs(idx - floor(sz.x / step_ * .5)), .5);
  col = over(col, mix(INK(.95), SIG(1.), mine) * uW.z * ch);
  float m = smoothstep(sz.x * .38, sz.x * .62, p.x);
  float bl = wave(l, vec2(1., 0.), vec2(0., 1.), a, 110., 2., -uT * .6, 1.2);
  float br = wave(l, vec2(1., 0.), vec2(0., 1.), a, 110., 2., uT * .6, 1.2);
  col = over(col, SIG(uW.w * bl * (1. - m)));
  col = over(col, INK(uW.w * br * m * .95));
  o = col;
}`;

  const band = root.querySelector('.ac-band');
  const plate = D2 && band ? D2.plate(band, { frag: BAND, anim: true, fps: 20, size: (W) => (W < 520 ? 7 : 8), u: { uW: [1, 0, 0, 0] }, before }) : null;
  const ROUTES = ['#/swap', '#/shield', '#/tac', '#/bridge'];
  let w = [1, 0, 0, 0], target = 0;
  function before() {
    let moving = false;
    w = w.map((v, i) => { const t = i === target ? 1 : 0, n = v + (t - v) * 0.12; if (Math.abs(t - n) > 0.004) moving = true; return Math.abs(t - n) > 0.004 ? n : t; });
    if (plate) plate.u.uW = w;
    return moving;
  }
  const tabs = [...root.querySelectorAll('.box-tabs a')];
  const lists = [...root.querySelectorAll('.ac-list')];
  const open = root.querySelector('[data-role="open"]');
  function pick(k) {
    target = k;
    tabs.forEach((t) => { const on = +t.dataset.k === k; t.toggleAttribute('aria-current', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    lists.forEach((l) => (l.hidden = +l.dataset.k !== k));
    if (open) open.href = ROUTES[k];
    if (D2 && D2.reduce) { w = w.map((_, i) => (i === k ? 1 : 0)); }
    if (plate) { plate.u.uW = w; plate.redraw(); }
  }
  tabs.forEach((t) => {
    t.addEventListener('click', (e) => { e.preventDefault(); pick(+t.dataset.k); });
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const k = (target + (e.key === 'ArrowRight' ? 1 : 3)) % 4;
      pick(k); tabs[k].focus(); e.preventDefault();
    });
  });
})();
