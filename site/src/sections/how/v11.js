/* How it works v11: the confirmations fill on Bitcoin, then one proof mark runs along each hairline in turn, Bitcoin to
   Proof to Ethereum to Back, and rests. Runs only while this variant is on screen; a still frame for reduced motion. */
(() => {
  const root = document.querySelector('#how > .v[data-v="11"]');
  if (!root) return;
  const links = [...root.querySelectorAll('.h11-link')];
  const marks = links.map((l) => l.querySelector('.h11-mark'));
  const ticks = [...root.querySelectorAll('.h11-conf i')];
  const count = root.querySelector('.h11-count');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FILL = 4800, START = 5400, LEG = 2600, PAUSE = 500, CYCLE = 22000, M = 22;
  let seen = false, raf = 0, t0 = 0, shown = -1;

  function fill(n) {
    if (n === shown) return;
    shown = n;
    ticks.forEach((t, i) => t.classList.toggle('on', i < n));
    count.textContent = n;
  }

  const ease = (x) => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  function place(i, p, o) {
    const l = links[i], m = marks[i];
    const across = l.offsetWidth >= l.offsetHeight;
    const len = (across ? l.offsetWidth : l.offsetHeight) - M;
    m.style.transform = across ? `translateX(${ease(p) * len}px)` : `translateY(${ease(p) * len}px)`;
    m.style.opacity = o;
  }

  function frame(now) {
    const t = (now - t0) % CYCLE;
    fill(t > CYCLE - 1400 ? 0 : Math.min(24, Math.floor((t / FILL) * 25)));
    links.forEach((_, i) => {
      const s = START + i * (LEG + PAUSE);
      const p = (t - s) / LEG;
      if (p < 0 || p > 1) { marks[i].style.opacity = 0; return; }
      place(i, p, Math.min(1, p * 8, (1 - p) * 8));
    });
    raf = requestAnimationFrame(frame);
  }

  function still() {
    cancelAnimationFrame(raf); raf = 0;
    fill(24);
    links.forEach((_, i) => { marks[i].style.opacity = 0; });
    if (links[0]) place(0, .5, 1);
  }

  function sync() {
    if (reduce || !seen || root.hidden) { still(); return; }
    if (!raf) { t0 = performance.now(); fill(0); raf = requestAnimationFrame(frame); }
  }

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(root);
  document.addEventListener('tacit:show', sync);
})();
