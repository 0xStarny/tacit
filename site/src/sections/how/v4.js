/* How it works v4: the Bitcoin tip the reflection guest is reading now, from mempool.space. */
(() => {
  window.D4 && D4.mount('how', (el) => {
    const h = el.querySelector('[data-d4="tip"]'), a = el.querySelector('[data-d4="ago"]');
    if (!h || !a) return {};
    let tip = null, off = null, clock = 0;
    const paint = () => {
      if (!tip) return;
      if (!tip.ok) { h.textContent = 'Not reachable now'; a.textContent = ''; return; }
      h.textContent = `Block ${D4.num(tip.height)}`;
      a.textContent = D4.ago(tip.time, true);
    };
    return {
      start() { off = D4.chain((t) => { tip = t; paint(); }); clock = setInterval(paint, 15000); },
      stop() { if (off) off(); off = null; clearInterval(clock); },
    };
  });
})();
