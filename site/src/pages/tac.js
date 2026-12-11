(() => {
  const page = document.querySelector('.page[data-page="tac"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const TAC = '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279';
  const pressed = (g, v) => $$('button', g).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  const fmtPx = (v) => '$' + (v >= 1 ? v.toFixed(2) : v.toPrecision(4));
  const goText = (b, out, inn, act) => { b.dataset.out = out; b.dataset.in = inn; if (act) b.dataset.action = act; T().refreshGo(); };

  /* ---------------- buy and sell ---------------- */
  const box = $('[data-role="trade"]');
  const pay = $('[data-role="pay"]', box), get = $('[data-role="get"]', box);
  const payIn = $('.fld-amt', pay.closest('.fld')), getIn = $('.fld-amt', get.closest('.fld'));
  const venue = $('[data-role="venue"]', box);
  const QUICK = { eth: ['0.05', '0.25', '1'], btc: ['0.001', '0.01'], tac: ['1000', '5000', '20000'] };
  const HINT = {
    best: 'Every venue is compared and the best price is picked for you.',
    precision: 'The Precision pool on Ethereum, where the reference price is set.',
    amm: 'The Tacit AMM on Ethereum.',
    private: 'Inside the private pool: no one sees the size or who traded.',
    book: 'TAC for sats, on the Bitcoin order book.',
  };
  let sell = false, limit = false;
  function sync() {
    const other = venue.dataset.value === 'book' ? 'btc' : (sell ? get : pay).dataset.asset === 'btc' ? 'btc' : 'eth';
    const chain = other === 'btc' ? 'Bitcoin' : venue.dataset.value === 'private' ? 'Private pool' : 'Wallet';
    pay.dataset.pick = sell ? 'tac' : 'eth,btc'; get.dataset.pick = sell ? 'eth,btc' : 'tac';
    pay.dataset.chain = get.dataset.chain = chain;
    T().assetBtn(pay, sell ? 'tac' : other); T().assetBtn(get, sell ? other : 'tac');
    $('[data-role="quick"]', box).innerHTML = (QUICK[pay.dataset.asset] || []).map((v) => `<button type="button" data-fill="${v}">${Number(v).toLocaleString('en-US')}</button>`).join('');
    $('[data-role="hint"]', box).textContent = HINT[venue.dataset.value] || HINT.best;
    $('[data-role="limit"]', box).hidden = !limit;
    $('[data-role="limit-unit"]', box).textContent = (other === 'btc' ? 'sats' : 'ETH') + ' per TAC';
    goText($('.go', box), sell ? 'Sign in to sell' : 'Sign in to buy', sell ? 'Review sell' : 'Review buy', sell ? 'Sell TAC' : 'Buy TAC');
    quote();
  }
  function quote() {
    const v = parseFloat(payIn.value) || 0, pa = T().usdOf(pay.dataset.asset), pb = T().usdOf(get.dataset.asset);
    getIn.value = v > 0 && pa && pb ? T().fmtNum((v * pa) / pb).replace(/,/g, '') : '';
    T().usdLine(get.closest('.fld'));
    $('[data-role="rate-row"]', box).hidden = !(v > 0);
    const other = sell ? get.dataset.asset : pay.dataset.asset, pt = T().usdOf('tac'), po = T().usdOf(other);
    $('[data-role="rate"]', box).textContent = pt && po
      ? other === 'btc' ? `1 TAC ≈ ${T().fmtNum((pt / po) * 1e8)} sats` : `1 TAC ≈ ${T().fmtNum(pt / po)} ETH`
      : 'Live on tacit.finance';
  }
  box.addEventListener('tacit:flip', () => { location.hash = sell ? '#/tac/buy' : '#/tac/sell'; });
  box.addEventListener('tacit:pick', (e) => {
    if (e.detail.id === 'btc') T().setChoice(venue, 'book');
    else if (e.detail.id === 'eth' && venue.dataset.value === 'book') T().setChoice(venue, 'best');
    sync();
  });
  box.addEventListener('tacit:choose', sync);
  box.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="order"]')) { limit = e.detail.value === 'limit'; sync(); } });
  payIn.addEventListener('input', quote);
  document.addEventListener('tacit:prices', quote);

  /* ---------------- bridge TAC ---------------- */
  const br = $('[data-role="bridge"]');
  const [from, to] = $$('.rp.chain', br), brAb = $('.ab', br);
  const speedSeg = $('[data-role="speed-seg"]', br);
  let speed = 'std', bguard = false;
  function bridgeSync() {
    const inbound = from.dataset.value === 'bitcoin';
    $('[data-role="speed"]', br).hidden = !inbound;
    if (!inbound) speed = 'std';
    pressed(speedSeg, speed);
    const fast = speed === 'fast';
    $('[data-role="arrives"]', br).textContent = inbound ? 'Private, on Ethereum' : 'At your Bitcoin address';
    $('[data-role="time"]', br).textContent = fast ? 'Minutes' : inbound ? 'A few hours' : 'A few hours, at most a day';
    $('[data-role="fee"]', br).textContent = fast ? 'Provider fee, 0 to 5%' : inbound ? 'Bitcoin network fee, in sats' : 'None, the relay pays';
    $('[data-role="time-tip"]', br).dataset.tip = inbound
      ? 'Waits for 24 Bitcoin confirmations, then one proof is checked on Ethereum. No multisig, federation or attestors.'
      : 'Burned on Ethereum, proven for Bitcoin, then sent to your address. Going to Bitcoin needs at least 20 TAC.';
    brAb.dataset.chain = inbound ? 'Bitcoin' : 'Private, Ethereum';
    T().assetBtn(brAb, 'tac');
  }
  br.addEventListener('tacit:choose', (e) => {
    if (bguard) return;
    const me = e.target, other = me === from ? to : from;
    if (me.classList.contains('chain') && other.dataset.value === me.dataset.value) {
      bguard = true; T().setChoice(other, me.dataset.value === 'bitcoin' ? 'ethereum' : 'bitcoin'); bguard = false;
    }
    bridgeSync();
  });
  br.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="speed-seg"]')) { speed = e.detail.value; bridgeSync(); } });

  /* ---------------- shield TAC ---------------- */
  const sh = $('[data-role="shield"]');
  const shAb = $('.ab', sh), where = $('[data-role="where"]', sh);
  let dir = 'in';
  function shieldSync() {
    const out = dir === 'out', chain = where.dataset.value === 'chain';
    $('[data-role="amt-l"]', sh).textContent = out ? 'You take out' : 'You shield';
    $('[data-role="where-l"]', sh).firstChild.textContent = out ? 'From ' : 'Into ';
    where.dataset.title = out ? 'From' : 'Into';
    shAb.dataset.chain = out ? (chain ? 'Tacit chain' : 'Private pool') : 'Wallet';
    T().assetBtn(shAb, 'tac');
    $('[data-role="fee"]', sh).textContent = !out ? 'None' : chain ? '0.1%' : '0.30% to 0.15%';
    goText($('.go', sh), out ? 'Sign in to take out' : 'Sign in to shield', 'Review', out ? 'Take out' : 'Shield');
  }
  sh.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="dir"]')) { dir = e.detail.value; shieldSync(); } });
  sh.addEventListener('tacit:choose', shieldSync);

  /* ---------------- governance ---------------- */
  const gov = $('#gov'), govSeg = $('[data-role="gov"]', gov);
  const govShow = (v) => { pressed(govSeg, v); $$('[data-gov]', gov).forEach((p) => (p.hidden = p.dataset.gov !== v)); };
  gov.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="gov"]')) govShow(e.detail.value); });

  /* ---------------- the chart: public pool candles, drawn in glyphs ---------------- */
  const wrap = $('[data-role="chart"]'), cv = $('[data-role="cv"]'), art = $('[data-role="art"]');
  const TF = { '1d': ['hour', 1, 24], '1w': ['hour', 4, 42], '1m': ['day', 1, 30], '3m': ['day', 1, 90], all: ['day', 1, 400] };
  const LABEL = { '1d': '24 hours', '1w': '7 days', '1m': '30 days', '3m': '90 days', all: 'since listing' };
  const cache = {};
  let range = '1w', pts = null, px = null;
  function load(r) {
    if (cache[r]) return cache[r];
    cache[r] = T().prices().then((p) => {
      const pair = p.tacPair;
      if (!pair) return null;
      const net = pair.chainId === 'ethereum' ? 'eth' : pair.chainId, [tf, ag, n] = TF[r];
      return fetch(`https://api.geckoterminal.com/api/v2/networks/${net}/pools/${pair.pairAddress}/ohlcv/${tf}?aggregate=${ag}&limit=${n}&currency=usd&token=${TAC}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((j) => (j?.data?.attributes?.ohlcv_list || []).map((c) => [c[0] * 1000, +c[4]]).filter((c) => c[1] > 0).reverse());
    }).catch(() => null);
    return cache[r];
  }
  function head(v, when) {
    $('[data-role="px"]').textContent = v ? fmtPx(v) : px ? fmtPx(px.tac) : 'Unavailable here';
    const ch = $('[data-role="ch"]');
    let c = null, lab = '';
    if (pts && pts.length > 1) { c = ((v || pts.at(-1)[1]) / pts[0][1] - 1) * 100; lab = LABEL[range]; }
    else if (px?.tacPair?.priceChange?.h24 != null) { c = +px.tacPair.priceChange.h24; lab = '24 hours'; }
    ch.textContent = c == null ? '' : `${c >= 0 ? '+' : ''}${c.toFixed(2)}% ${lab}`;
    ch.dataset.z = c == null ? '' : c >= 0 ? 'up' : 'down';
    $('[data-role="when"]').textContent = when || '';
  }
  function draw() {
    const W = wrap.clientWidth, H = wrap.clientHeight;
    if (!pts || pts.length < 2 || !W) { cv.hidden = true; art.hidden = false; $('[data-role="hi"]').textContent = $('[data-role="lo"]').textContent = ''; return; }
    art.hidden = true; cv.hidden = false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const x = cv.getContext('2d'), css = getComputedStyle(page), vals = pts.map((p) => p[1]);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const size = W < 520 ? 10 : 11;
    x.font = `${size}px "IBM Plex Mono", ui-monospace, monospace`; x.textBaseline = 'top';
    const cw = x.measureText('M').width, chh = Math.round(size * 1.4);
    const cols = Math.floor(W / cw), rows = Math.floor(H / chh);
    const lo = Math.min(...vals), hi = Math.max(...vals), n = pts.length;
    /* the price at any column, read between candles */
    const at = (c) => { const f = (c / (cols - 1)) * (n - 1), i = Math.floor(f), k = f - i; return vals[i] + ((vals[Math.min(n - 1, i + 1)] - vals[i]) * k); };
    const rowOf = (v) => Math.round(1 + (1 - (v - lo) / (hi - lo || 1)) * (rows - 4));
    const R = Array.from({ length: cols }, (_, c) => rowOf(at(c)));
    const ink = css.getPropertyValue('--ink').trim(), mute = css.getPropertyValue('--ink-3').trim(), sig = css.getPropertyValue('--signal').trim();
    const hot = Math.max(1, Math.round(cols * 0.08));
    for (let c = 0; c < cols; c++) {
      const r = R[c], prev = R[c - 1] ?? r, next = R[c + 1] ?? r;
      /* the fill: a hatch that thins out toward the floor */
      x.fillStyle = mute;
      for (let y = r + 1; y < rows; y++) { x.globalAlpha = 0.42 * (1 - (y - r) / (rows - r + 2)); x.fillText((c + y) % 2 ? '/' : '\\', c * cw, y * chh); }
      /* the line: its glyph follows the slope, and a steep step is filled in */
      x.globalAlpha = 1; x.fillStyle = c >= cols - hot ? sig : ink;
      const ch = next < r ? '/' : next > r ? '\\' : prev < r ? '\\' : prev > r ? '/' : '-';
      x.fillText(ch, c * cw, r * chh);
      for (let y = Math.min(r, prev) + 1; y < Math.max(r, prev); y++) x.fillText('|', c * cw, y * chh);
    }
    x.globalAlpha = 1;
    $('[data-role="hi"]').textContent = 'High ' + fmtPx(hi);
    $('[data-role="lo"]').textContent = 'Low ' + fmtPx(lo);
  }
  function show(r) {
    range = r;
    pressed($('[data-role="range"]'), r);
    load(r).then((list) => { if (range !== r) return; pts = list && list.length > 1 ? list : null; draw(); head(); });
  }
  $('[data-role="range"]').addEventListener('tacit:seg', (e) => show(e.detail.value));
  wrap.addEventListener('pointermove', (e) => {
    if (!pts || cv.hidden) return;
    const r = wrap.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1))));
    const xl = $('[data-role="x"]');
    xl.hidden = false; xl.style.left = (i / (pts.length - 1)) * 100 + '%';
    const d = new Date(pts[i][0]);
    head(pts[i][1], d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + (TF[range][0] === 'hour' ? ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''));
  });
  wrap.addEventListener('pointerleave', () => { $('[data-role="x"]').hidden = true; head(); });
  new ResizeObserver(() => { if (!page.hidden) draw(); }).observe(wrap);
  document.addEventListener('tacit:theme', () => requestAnimationFrame(draw));

  document.addEventListener('tacit:prices', (e) => {
    px = e.detail;
    const ps = px.tacPairs || [], sum = (f) => ps.reduce((s, p) => s + (f(p) || 0), 0);
    $('[data-role="fdv"]').textContent = px.tac ? '$' + T().fmtUsd(px.tac * 21e6) : 'None';
    $('[data-role="liqd"]').textContent = ps.length ? '$' + T().fmtUsd(sum((p) => p.liquidity?.usd)) : 'None';
    $('[data-role="vol"]').textContent = ps.length ? '$' + T().fmtUsd(sum((p) => p.volume?.h24)) : 'None';
    head();
  });

  /* ---------------- views: buy, sell, bridge, shield; vote, delegate and propose open the governance box ---------------- */
  let first = true;
  document.addEventListener('tacit:view', (e) => {
    const { page: pk, view } = e.detail;
    if (pk !== 'tac') return;
    if (first) { first = false; show(range); }
    else requestAnimationFrame(draw);
    if (view === 'buy' || view === 'sell') { sell = view === 'sell'; sync(); }
    if (['vote', 'delegate', 'propose'].includes(view)) {
      govShow(view);
      requestAnimationFrame(() => gov.scrollIntoView({ block: 'start' }));
    } else if (e.detail.parts[1] && innerWidth <= 1000) requestAnimationFrame(() => $('#tac-act').scrollIntoView({ block: 'start' }));
  });

  const boot = () => {
    T().setChoice(from, 'bitcoin'); T().setChoice(to, 'ethereum');
    sync(); bridgeSync(); shieldSync();
  };
  if (window.Tacit) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
