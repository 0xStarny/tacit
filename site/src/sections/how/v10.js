/* How it works v10: the line runs from the first step to the last; one proof mark travels down it slowly, and the
   24 confirmations fill while it passes Bitcoin. Runs only while this variant is on screen; a still frame for reduced motion. */
(() => {
  const root = document.querySelector('#how > .v[data-v="10"]');
  if (!root) return;
  const list = root.querySelector('.h10-steps');
  const spine = root.querySelector('.h10-spine');
  const mark = root.querySelector('.h10-mark');
  const knots = [...root.querySelectorAll('.h10-knot')];
  const ticks = [...root.querySelectorAll('.h10-conf i')];
  const count = root.querySelector('.h10-count');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RUN = 15000, CYCLE = 24000, M = 28;
  let ys = [], len = 0, seen = false, raf = 0, t0 = 0, shown = -1;

  // place the line from the first knot to the last one, in the list's own (unzoomed) pixels
  function measure() {
    const z = parseFloat(getComputedStyle(list).zoom) || 1;
    const top = list.getBoundingClientRect().top;
    ys = knots.map((k) => { const r = k.getBoundingClientRect(); return (r.top + r.height / 2 - top) / z; });
    if (ys.length < 2) return;
    len = ys[ys.length - 1] - ys[0];
    spine.style.top = ys[0] + 'px';
    spine.style.bottom = 'auto';
    spine.style.height = len + 'px';
  }

  function fill(n) {
    if (n === shown) return;
    shown = n;
    ticks.forEach((t, i) => t.classList.toggle('on', i < n));
    count.textContent = n;
  }

  const ease = (x) => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  function frame(now) {
    const t = (now - t0) % CYCLE;
    const p = Math.min(t / RUN, 1);
    const y = ease(p) * len;
    mark.style.transform = `translateY(${Math.max(0, Math.min(len - M, y - M / 2))}px)`;
    mark.style.opacity = t < 600 ? t / 600 : (t < RUN ? (t > RUN - 900 ? (RUN - t) / 900 : 1) : 0);
    // confirmations: from the Bitcoin step to the Ethereum step
    const a = ys[1] - ys[0], b = ys[2] - ys[0];
    if (t > CYCLE - 1500) fill(0);
    else fill(Math.max(0, Math.min(24, Math.floor(((y - a) / (b - a)) * 25))));
    raf = requestAnimationFrame(frame);
  }

  function still() {
    cancelAnimationFrame(raf); raf = 0;
    fill(24);
    if (len) { mark.style.opacity = 1; mark.style.transform = `translateY(${(ys[2] - ys[0]) - M / 2}px)`; }
  }

  function sync() {
    const on = seen && !root.hidden;
    if (!root.hidden) measure();
    if (reduce || !on) { still(); return; }
    if (!raf) { t0 = performance.now(); fill(0); raf = requestAnimationFrame(frame); }
  }

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(root);
  document.addEventListener('tacit:show', sync);
  new ResizeObserver(() => { if (!root.hidden) measure(); }).observe(list);
  if (document.fonts) document.fonts.ready.then(() => { if (!root.hidden) measure(); });
})();
