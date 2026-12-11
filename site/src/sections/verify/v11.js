/* Verify v11: the mark's ring is a guilloché band, eight closed lines r(a) = R + A sin(k a + phase) with their phases
   spread evenly, so they weave like the tint of a printed seal. Half drift one way and half the other, very slowly,
   redrawn about 15 times a second, only while this proposal is shown and on screen. Reduced motion: a still frame. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="11"]');
  const band = root && root.querySelector('.s11-band');
  if (!band) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const L = 8, K = 12, R = 33, A = 3.4, N = 288, SPEED = 0.07;
  const paths = Array.from({ length: L }, () => band.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));
  function draw(t) {
    paths.forEach((p, i) => {
      const ph = (i / L) * Math.PI * 2 + (i % 2 ? -1 : 1) * t * SPEED;
      let d = '';
      for (let j = 0; j < N; j++) {
        const a = (j / N) * Math.PI * 2;
        const r = R + A * Math.sin(K * a + ph);
        d += (j ? 'L' : 'M') + (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2);
      }
      p.setAttribute('d', d + 'Z');
    });
  }
  draw(0);
  if (reduce) return;

  let shown = false, seen = false, raf = 0, last = 0, t = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 66) return;
    const dt = last ? Math.min(now - last, 200) / 1000 : 0;
    last = now; t += dt; draw(t);
  }
  const sync = () => {
    const on = shown && seen;
    if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === 'verify' || d.section === '*') { shown = !root.hidden; sync(); }
  });
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; sync(); }).observe(root);
})();
