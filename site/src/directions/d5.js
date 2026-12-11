/* Direction 5, Live network: one public feed shared by every v5 section.
   Sources, all public and keyless: mempool.space (tip height, recent blocks, fee rates), the app's own price read
   (window.Tacit.prices(), the tacit:prices event) and api.tacit.finance (farms). Reads are cached in memory and in
   sessionStorage, shared by the sections, and refreshed only while a v5 variant is shown and the tab is visible.
   Markup: <span data-d5="key[:arg]"> is filled in place. A read that fails shows a quiet word, never a guess.
   Drawings go through window.TacitAscii.post(), as the app's menu art does. */
(() => {
  const MS = 'https://mempool.space/api';
  const FARM = 'https://api.tacit.finance/farm/program?network=mainnet';
  const TTL = { tip: 30e3, blocks: 240e3, fees: 60e3, farm: 120e3, deep: 300e3 };
  const RETRY = 30e3;
  const S = { tip: null, blocks: null, deep: null, fees: null, farm: null, px: null, farmMeta: null };
  const at = {}, bad = {}, badAt = {}, busy = {}, subs = {}, want = new Set();
  const store = (() => { try { return window.sessionStorage; } catch (e) { return null; } })();

  /* ---------- cache: a reload shows the last read at once, with its true age, then refreshes ---------- */
  ['tip', 'blocks', 'deep', 'fees', 'farm', 'farmMeta'].forEach((k) => {
    try {
      const c = JSON.parse(store?.getItem('tacit-d5-' + k) || 'null');
      if (c && Date.now() - c.at < 15 * 60e3) { S[k] = c.v; at[k] = c.at; }
    } catch (e) {}
  });
  const save = (k) => { try { store?.setItem('tacit-d5-' + k, JSON.stringify({ v: S[k], at: at[k] })); } catch (e) {} };

  /* ---------- reads ---------- */
  const signal = () => (window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(12e3) : undefined);
  async function get(u, text) {
    const t0 = performance.now();
    const r = await fetch(u, { signal: signal() });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const body = text ? await r.text() : await r.json();
    return { body, status: r.status, ms: Math.round(performance.now() - t0) };
  }
  const slim = (b) => (b && b.height ? {
    height: b.height, id: b.id, ts: b.timestamp, tx: b.tx_count, size: b.size, weight: b.weight,
    median: b.extras?.medianFee, range: b.extras?.feeRange, fees: b.extras?.totalFees, pool: b.extras?.pool?.name || '',
  } : null);
  function put(k, v) { S[k] = v; at[k] = Date.now(); bad[k] = false; save(k); emit(k); }
  function miss(k) { bad[k] = true; badAt[k] = Date.now(); emit(k); }

  async function pull(k) {
    if (busy[k]) return;
    busy[k] = true;
    try {
      if (k === 'tip') {
        const { body } = await get(MS + '/blocks/tip/height', true);
        const n = parseInt(body, 10);
        if (!(n > 0)) throw new Error('tip');
        const moved = n !== S.tip;
        put('tip', n);
        if (moved || !S.blocks || S.blocks[0].height !== n) { busy.tip = false; pull('blocks'); }
      } else if (k === 'blocks') {
        const { body } = await get(MS + '/v1/blocks');
        const list = (Array.isArray(body) ? body : []).map(slim).filter(Boolean);
        if (!list.length) throw new Error('blocks');
        put('blocks', list);
        if (!(S.tip >= list[0].height)) put('tip', list[0].height);
        if (want.has('deep') && (!S.deep || S.deep[0].height !== list[list.length - 1].height - 1)) { busy.blocks = false; pull('deep'); }
      } else if (k === 'deep') {
        const low = S.blocks?.[S.blocks.length - 1]?.height;
        if (!low) { busy.deep = false; return; }
        const { body } = await get(MS + '/v1/blocks/' + (low - 1));
        const list = (Array.isArray(body) ? body : []).map(slim).filter(Boolean);
        if (!list.length) throw new Error('deep');
        put('deep', list);
      } else if (k === 'fees') {
        const { body } = await get(MS + '/v1/fees/recommended');
        if (!(Number(body?.fastestFee) > 0)) throw new Error('fees');
        put('fees', body);
      } else if (k === 'farm') {
        const r = await get(FARM);
        if (!r.body || !Array.isArray(r.body.pools)) throw new Error('farm');
        S.farmMeta = { status: r.status, ms: r.ms };
        at.farmMeta = Date.now(); save('farmMeta');
        put('farm', r.body);
      }
    } catch (e) { miss(k); }
    busy[k] = false;
  }

  /* prices: the app reads them once per visit; we take its read */
  function takePx(p) {
    if (!p) return;
    S.px = p; at.px = Date.now(); bad.px = !(p.btc > 0 || p.eth > 0 || p.tac > 0); emit('px');
  }
  document.addEventListener('tacit:prices', (e) => takePx(e.detail));
  function askPx() {
    const T = window.Tacit;
    if (T && T.px && T.px()) return takePx(T.px());
    if (T && T.prices) T.prices().then(takePx).catch(() => miss('px'));
    setTimeout(() => { if (!S.px) miss('px'); }, 20e3);
  }

  /* ---------- schedule: only while a v5 variant is shown and the tab is visible ---------- */
  const shown = () => [...document.querySelectorAll('.v[data-v="5"]')].some((v) => !v.hidden && v.offsetParent !== null);
  function tick() {
    if (document.hidden || !shown()) return;
    const now = Date.now();
    want.forEach((k) => {
      if (busy[k]) return;
      if (bad[k] && now - (badAt[k] || 0) < RETRY) return;
      if (!at[k] || now - at[k] > TTL[k]) pull(k);
    });
  }
  let pxAsked = false;
  function need(keys) {
    [].concat(keys).forEach((k) => {
      if (k === 'px') { if (!pxAsked) { pxAsked = true; askPx(); } return; }
      if (!TTL[k]) return;
      want.add(k);
      if (k === 'blocks' || k === 'deep') want.add('tip');
      if (k === 'deep') want.add('blocks');
    });
    queueMicrotask(tick);
  }
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  document.addEventListener('tacit:show', () => setTimeout(tick, 50));

  /* ---------- formats ---------- */
  const int = (n) => Math.round(n).toLocaleString('en-US');
  const usd = (v) => (!(v > 0) ? null : v >= 1000 ? '$' + int(v) : v >= 1 ? '$' + v.toFixed(2) : '$' + (+v.toPrecision(3)));
  const pad = (n) => String(n).padStart(2, '0');
  function dur(s) {
    s = Math.max(0, Math.round(s));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min ' + pad(s % 60) + ' s';
    const h = Math.floor(m / 60);
    if (h < 48) return h + ' h ' + pad(m % 60) + ' min';
    return Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
  }
  const short = (s) => {
    s = Math.max(0, Math.round(s));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    return h < 48 ? h + ' h ' + pad(m % 60) + ' min' : Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
  };
  const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const fee = (v) => (v >= 10 ? int(v) : (+(+v).toFixed(1)).toString());
  /* the farms, named as the app names them (its pid map), with the app's own APR formula */
  const FARMS = { 0: ['tETH and TAC', 'teth', 'tac'], 1: ['tETH and cUSD', 'teth', 'cusd'], 2: ['tETH and cBTC', 'teth', 'cbtc'], 1000: ['SPX and TAC', 'spx', 'tac'], 1001: ['tETH and SPX', 'teth', 'spx'] };
  const CETH = '0x3cba71e1114af183cdeacc6b8457a474d17529fd28704480ca799d0d03126f34';
  const TAC_ID = '0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b';
  function farms() {
    const f = S.farm;
    if (!f) return null;
    const px = S.px || {}, tacEth = px.tac > 0 && px.eth > 0 ? px.tac / px.eth : 0;
    return f.pools.map((p) => {
      const r = p.reserves || {}, ida = String(r.assetA).toLowerCase(), idb = String(r.assetB).toLowerCase();
      const a = Number(r.reserveA) / 1e8, b = Number(r.reserveB) / 1e8;
      let worth = null;
      if (ida !== CETH) {
        if (idb === CETH) worth = 2 * b;
        else if (tacEth > 0 && (ida === TAC_ID || idb === TAC_ID)) worth = 2 * (ida === TAC_ID ? a : b) * tacEth;
      } else {
        const other = String(p.pair || '').split('/').find((x) => x !== 'cETH');
        const unit = other === 'TAC' ? tacEth : other === 'cUSD' ? (px.eth > 0 ? 1 / px.eth : 0) : other === 'cBTC' ? (px.eth > 0 && px.btc > 0 ? px.btc / px.eth : 0) : 0;
        worth = unit > 0 ? a + b * unit : 2 * a;
      }
      const total = Number(r.lpTotalShares || 0), staked = Number(p.totalShares || 0), day = Number(p.tacPerDayForPool) || 0;
      const inFarm = worth != null && total > 0 && staked > 0 ? (worth * staked) / total : null;
      const apr = inFarm > 0 && tacEth ? (day * 365 * tacEth / inFarm) * 100 : null;
      const ep = p.epoch || f.epoch || {};
      return { pid: p.pid, name: (FARMS[p.pid] || [String(p.pair || '').replace('cETH', 'tETH').replace('/', ' and ')])[0], icons: (FARMS[p.pid] || []).slice(1), day, apr, idle: !!p.idle, feeBps: p.feeBps, ends: ep.periodFinish, a, b, ida, idb, pair: p.pair };
    });
  }
  const pct = (n) => (n >= 100 ? int(n) : n.toLocaleString('en-US', { maximumFractionDigits: 1 })) + '%';

  /* ---------- bindings: data-d5="key[:arg]" ---------- */
  const B = {
    tip: { src: 'tip', v: () => S.tip && int(S.tip) },
    fee: { src: 'fees', v: () => S.fees && fee(S.fees.fastestFee) },
    halfhour: { src: 'fees', v: () => S.fees && fee(S.fees.halfHourFee) },
    hour: { src: 'fees', v: () => S.fees && fee(S.fees.hourFee) },
    economy: { src: 'fees', v: () => S.fees && fee(S.fees.economyFee) },
    btc: { src: 'px', v: () => usd(S.px?.btc) },
    eth: { src: 'px', v: () => usd(S.px?.eth) },
    tac: { src: 'px', v: () => usd(S.px?.tac) },
    farmday: { src: 'farm', v: () => S.farm && int(Number(S.farm.epoch?.ratePerDayTac) || 0) },
    farms: { src: 'farm', v: () => S.farm && String(S.farm.pools.length) },
    ethblock: { src: 'farm', v: () => S.farm && S.farm.block > 0 && int(S.farm.block) },
    sincedeploy: { src: 'farm', v: (a) => S.farm && S.farm.block > +a && int(S.farm.block - +a) },
    depth: { src: 'tip', v: (a) => S.tip && int(S.tip - +a + 1) },
    since: { src: 'tip', v: (a) => S.tip && int(S.tip - +a) },
    back: { src: 'tip', v: (a) => S.tip && int(S.tip - +a) },
    tacusd: { src: 'px', v: (a) => (S.px?.tac > 0 ? usd(S.px.tac * +a) : null) },
    ago: { src: 'blocks', tick: true, v: () => S.blocks && dur(Date.now() / 1000 - S.blocks[0].ts) },
    pool: { src: 'blocks', v: () => S.blocks && (S.blocks[0].pool || 'unknown pool') },
    read: { src: (a) => a, tick: true, v: (a) => at[a] && 'Read at ' + clock(at[a]) },
    age: { src: (a) => a, tick: true, v: (a) => at[a] && 'read ' + short((Date.now() - at[a]) / 1000) + ' ago' },
  };
  function fill(el) {
    const [k, a] = el.dataset.d5.split(':');
    const b = B[k];
    if (!b) return;
    const src = typeof b.src === 'function' ? b.src(a) : b.src;
    let v = null;
    try { v = b.v(a); } catch (e) { v = null; }
    if (v != null && v !== false && v !== '') {
      if (el.textContent !== v) el.textContent = v;
      el.dataset.state = 'ok';
    } else {
      const off = bad[src] || (at[src] && !busy[src]);
      const w = off ? ('off' in el.dataset ? el.dataset.off : 'unavailable') : ('wait' in el.dataset ? el.dataset.wait : 'reading');
      if (el.textContent !== w) el.textContent = w;
      el.dataset.state = off ? 'off' : 'wait';
    }
  }
  let pend = 0;
  function bindAll() {
    pend = 0;
    document.querySelectorAll('.v[data-v="5"]:not([hidden]) [data-d5]').forEach(fill);
  }
  const later = () => { if (!pend) pend = requestAnimationFrame(bindAll); };
  function emit(k) {
    (subs[k] || []).forEach((fn) => { try { fn(S[k], S); } catch (e) { console.error(e); } });
    later();
  }
  function on(k, fn) {
    (subs[k] = subs[k] || []).push(fn);
    if (S[k] != null || bad[k]) { try { fn(S[k], S); } catch (e) { console.error(e); } }
  }
  /* clocks: one second, only what is on screen */
  setInterval(() => {
    if (document.hidden) return;
    document.querySelectorAll('.v[data-v="5"]:not([hidden]) [data-d5^="ago"], .v[data-v="5"]:not([hidden]) [data-d5^="read"], .v[data-v="5"]:not([hidden]) [data-d5^="age"]').forEach(fill);
    (subs.second || []).forEach((fn) => fn());
  }, 1000);
  /* every binding on a shown v5 variant asks for its own source */
  function autoNeed() {
    const keys = new Set();
    document.querySelectorAll('.v[data-v="5"]:not([hidden]) [data-d5]').forEach((el) => {
      const [k, a] = el.dataset.d5.split(':'), b = B[k];
      if (b) keys.add(typeof b.src === 'function' ? b.src(a) : b.src);
    });
    if (keys.size) need([...keys]);
  }
  document.addEventListener('tacit:show', () => { later(); setTimeout(autoNeed, 0); });

  /* ---------- drawing: any canvas frame, posted as characters like the app's art ---------- */
  function inks(el) {
    const cs = getComputedStyle(el);
    return { base: cs.getPropertyValue('--ink-2').trim() || '#9A9BA1', ink: cs.getPropertyValue('--ink').trim() || '#E4E4E1', sig: cs.getPropertyValue('--signal').trim() || '#F7931A' };
  }
  function post(src, view, W, H, size, el) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const c = inks(el || view);
    if (window.TacitAscii && TacitAscii.post) TacitAscii.post(src, view, { W, H, dpr, size: size || 10, base: c.base, ink: c.ink, sig: c.sig });
    else { const x = view.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h); }
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.D5 = { S, at, bad, need, on, fill: later, farms, post, reduce, fmt: { int, usd, dur, short, clock, fee, pct } };
})();
