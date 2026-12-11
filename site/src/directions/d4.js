/* Direction 4, shared. D4.mount runs a section's motion only while its variant is shown and on screen.
   D4.chain reads the Bitcoin tip from mempool.space once a minute for whoever listens, and stays quiet on failure. */
(() => {
  const D4 = (window.D4 = window.D4 || {});
  D4.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  D4.mount = (key, init) => {
    const el = document.querySelector(`#${key} > .v[data-v="4"]`);
    if (!el) return;
    const api = init(el) || {};
    let on = false, seen = false;
    const sync = () => {
      const want = seen && !el.hidden && !document.hidden;
      if (want === on) return;
      on = want;
      const f = on ? api.start : api.stop;
      if (f) f();
    };
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }, { rootMargin: '120px 0px' }).observe(el);
    document.addEventListener('tacit:show', sync);
    document.addEventListener('visibilitychange', sync);
  };

  const subs = new Set();
  let last = null, timer = 0, busy = false;
  const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  async function pull() {
    if (busy) return;
    busy = true;
    const [blocks, fees] = await Promise.all([get('https://mempool.space/api/v1/blocks'), get('https://mempool.space/api/v1/fees/recommended')]);
    busy = false;
    const b = Array.isArray(blocks) ? blocks[0] : null;
    if (b && Number.isFinite(b.height)) last = { ok: true, height: b.height, time: b.timestamp * 1000, fee: Number(fees && fees.fastestFee) || 0 };
    else if (!last) last = { ok: false };
    subs.forEach((f) => f(last));
  }
  D4.chain = (fn) => {
    subs.add(fn);
    if (last) fn(last);
    if (!timer) { pull(); timer = setInterval(pull, 60000); }
    return () => { subs.delete(fn); if (!subs.size) { clearInterval(timer); timer = 0; } };
  };

  D4.num = (n) => Number(n).toLocaleString('en-US');
  /* "4 min 12 s ago"; coarse drops the seconds */
  D4.ago = (t, coarse) => {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return coarse ? 'under a minute ago' : `${s} s ago`;
    const m = Math.floor(s / 60);
    if (m < 60) return coarse ? `${m} min ago` : `${m} min ${s % 60} s ago`;
    return `${Math.floor(m / 60)} h ${m % 60} min ago`;
  };
})();
