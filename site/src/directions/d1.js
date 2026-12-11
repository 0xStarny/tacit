/* Direction 1, product first: shared helpers for the v1 sections.
   TacitD1.scene(key, play) runs play(ctl) while #key's v1 is shown and on screen, and stops it otherwise.
   ctl.wait(ms) rejects when the scene stops, so a play loop is plain async code. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STOP = { stop: true };
  const cache = new Map();

  function json(url, ms = 10000) {
    if (!cache.has(url)) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const t = ctrl ? setTimeout(() => ctrl.abort(), ms) : 0;
      cache.set(url, fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then((r) => (r.ok ? r.json() : null)).catch(() => null).finally(() => clearTimeout(t)));
    }
    return cache.get(url);
  }

  const px = () => (window.Tacit && window.Tacit.px && window.Tacit.px()) || null;
  /* the app reads public prices once (CoinGecko, DexScreener, mempool.space); the landing asks for them too */
  let asked = false;
  function onPrices(fn) {
    const now = px();
    if (now) fn(now);
    document.addEventListener('tacit:prices', (e) => fn(e.detail || px()));
    if (!asked && !now && window.Tacit && window.Tacit.prices) { asked = true; try { window.Tacit.prices(); } catch (e) { /* quiet: the boxes keep their fallbacks */ } }
  }

  const num = (v, d = 4) => {
    if (window.Tacit && window.Tacit.fmtNum) return window.Tacit.fmtNum(v, d);
    if (!isFinite(v) || v <= 0) return '0';
    return v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? (+v.toFixed(2)).toLocaleString('en-US') : String(+v.toPrecision(d));
  };
  const usd = (v) => {
    if (window.Tacit && window.Tacit.fmtUsd) return window.Tacit.fmtUsd(v);
    return v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v > 0 ? v.toPrecision(2) : '0';
  };

  function scene(key, play) {
    const el = document.querySelector('#' + key + ' > .v[data-v="1"]');
    if (!el) return null;
    let seen = false, gen = 0, running = false;
    const pend = new Set();
    const ctl = {
      el, reduce,
      wait(ms) {
        const g = gen;
        return new Promise((res, rej) => {
          const o = { rej };
          o.t = setTimeout(() => { pend.delete(o); g === gen ? res() : rej(STOP); }, ms);
          pend.add(o);
        });
      },
      /* run fn on every frame until the scene stops; fn gets the time and returns false to end */
      frames(fn) {
        const g = gen;
        return new Promise((res, rej) => {
          const step = (t) => {
            if (g !== gen) return rej(STOP);
            if (fn(t) === false) return res();
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      },
      get on() { return running; },
    };
    function start() {
      if (running) return;
      running = true;
      gen++;
      Promise.resolve().then(() => play(ctl)).catch((e) => { if (e !== STOP) console.error(e); });
    }
    function stop() {
      if (!running) return;
      running = false;
      gen++;
      pend.forEach((o) => { clearTimeout(o.t); o.rej(STOP); });
      pend.clear();
    }
    const update = () => (!el.hidden && seen && !document.hidden ? start() : stop());
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; update(); }, { rootMargin: '60px 0px' }).observe(el);
    } else { seen = true; }
    document.addEventListener('tacit:show', (e) => {
      const d = e.detail || {};
      if (d.section === key || d.section === '*') requestAnimationFrame(update);
    });
    document.addEventListener('visibilitychange', update);
    ctl.restart = () => { stop(); update(); };
    return ctl;
  }

  window.TacitD1 = { reduce, STOP, json, px, onPrices, num, usd, scene };
})();
