/* Hero v4: the Bitcoin tip, read live from mempool.space, its age counted while the hero is on screen. */
(() => {
  window.D4 && D4.mount('hero', (el) => {
    const out = el.querySelector('[data-d4="tip"]');
    if (!out) return {};
    let tip = null, off = null, clock = 0;
    const paint = () => {
      if (!tip) return;
      if (!tip.ok) { out.textContent = 'Not reachable right now'; return; }
      out.textContent = `Block ${D4.num(tip.height)}, found ${D4.ago(tip.time, D4.reduce)}`;
    };
    return {
      start() {
        off = D4.chain((t) => { tip = t; paint(); });
        clock = setInterval(paint, D4.reduce ? 30000 : 1000);
      },
      stop() { if (off) off(); off = null; clearInterval(clock); },
    };
  });
})();
