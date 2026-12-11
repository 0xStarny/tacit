/* ---- portfolio ---- */
(() => {
  const page = document.querySelector('.page[data-page="portfolio"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;

  /* ---------- send: quick amounts and rows follow the asset ---------- */
  const QUICK = { eth: ['0.1', '0.5', '1'], tac: ['500', '1000'], btc: ['0.005', '0.01'], cusd: ['100', '500'], usdc: ['25', '100'], usdt: ['25', '100'] };
  const send = $('[data-role="send"]');
  const ab = $('.ab', send), quick = $('[data-role="quick"]', send), fromRp = $('[data-role="from-rp"]', send);
  let guard = false;
  function sendSync() {
    if (guard) return;
    const a = ab.dataset.asset, btc = a === 'btc';
    quick.innerHTML = (QUICK[a] || []).map((v) => `<button type="button" data-fill="${v}">${Number(v).toLocaleString('en-US')}</button>`).join('');
    fromRp.hidden = btc;
    $('[data-role="on"]', send).hidden = btc || fromRp.dataset.value !== 'pay';
    $('[data-role="btc"]', send).hidden = !btc;
    $('[data-role="to"]', send).placeholder = btc ? 'tacit1..., sp1... or bc1...' : 'tacit1..., name.wei or 0x...';
    if (fromRp.dataset.value === 'chain' && a !== 'tac') { guard = true; T().setChoice(fromRp, 'pay'); guard = false; }
    T().usdLine(ab.closest('.fld'));
  }
  send.addEventListener('tacit:pick', sendSync);
  send.addEventListener('tacit:choose', (e) => {
    if (e.target === fromRp && e.detail.value === 'chain' && ab.dataset.asset !== 'tac') T().assetBtn(ab, 'tac');
    sendSync();
  });

  /* ---------- claim link: leave or claim ---------- */
  const link = $('[data-role="link"]');
  link.addEventListener('tacit:seg', (e) => {
    if (!e.target.closest('[data-role="mode"]')) return;
    $$('[data-mode]', link).forEach((m) => (m.hidden = m.dataset.mode !== e.detail.value));
    T().refreshGo();
  });

  /* ---------- lists ---------- */
  const OPEN = {
    activity: () => T().dialog('Activity', `<div class="empty"><b>Nothing yet</b><p>Swaps, payments, bridges and proofs show here as they move. Kept in this browser only; your balances never depend on it.</p></div>`),
    positions: () => T().dialog('Positions', `<div class="empty"><b>No liquidity, farm or loan yet</b><p>What you put to work shows here.</p><div class="dlg-acts"><a class="btn btn-line btn-sm" href="#/earn" data-close>Earn</a><a class="btn btn-line btn-sm" href="#/borrow" data-close>Borrow</a></div></div>`),
    recent: () => T().dialog('Recent payments', `<div class="empty"><b>No payments yet</b><p>Kept in this browser only. Your balances never depend on it.</p></div>`),
    links: () => T().dialog('Links you made', `<div class="empty"><b>No links yet</b><p>Links you make here stay listed so you can copy them again or take the TAC back.</p></div>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) OPEN[b.dataset.open]();
  });

  /* ---------- a row's Send (?a=tac) fills the box; on a phone the box comes into view ---------- */
  document.addEventListener('tacit:view', (e) => {
    const { page: pk, view, parts, q } = e.detail;
    if (pk !== 'portfolio') return;
    $$('.pf-a[data-act]').forEach((x) => (x.dataset.act === view ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')));
    const a = q && q.get('a');
    if (a && T().assets[a]) { T().assetBtn(ab, a); sendSync(); }
    if ((parts[1] || a) && innerWidth <= 1000) requestAnimationFrame(() => $('#pf-act').scrollIntoView({ block: 'start' }));
  });

  const boot = () => sendSync();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- trade ---- */
(() => {
  const page = document.querySelector('.page[data-page="trade"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const goText = (b, out, inn) => { b.dataset.out = out; b.dataset.in = inn; T().refreshGo(); };
  const QUICK = { eth: ['0.1', '0.5', '1'], teth: ['0.1', '0.5', '1'], tac: ['500', '1000', '5000'], btc: ['0.001', '0.01'], cbtc: ['0.001', '0.01'], cusd: ['100', '500'], usdc: ['100', '500'], usdt: ['100', '500'] };
  const chips = (id) => (QUICK[id] || []).map((v) => `<button type="button" data-fill="${v}">${Number(v).toLocaleString('en-US')}</button>`).join('');

  /* ---------- swap ---------- */
  const sw = $('[data-role="swap"]');
  const pay = $('[data-role="pay"]', sw), get = $('[data-role="get"]', sw);
  const fromSrc = $('[data-role="from-src"]', sw), toSrc = $('[data-role="to-src"]', sw);
  const priv = $('[data-role="priv"]', sw), payIn = $('.fld-amt', pay.closest('.fld')), getIn = $('.fld-amt', get.closest('.fld'));
  let guard = false;
  function swapSync() {
    if (guard) return;
    guard = true;
    const a = pay.dataset.asset, b = get.dataset.asset, on = priv.checked;
    /* where each side sits follows the asset: BTC is on Bitcoin, the Tacit chain holds only TAC */
    if (a === 'btc') T().setChoice(fromSrc, 'bitcoin');
    else if (fromSrc.dataset.value === 'bitcoin' || (fromSrc.dataset.value === 'chain' && a !== 'tac')) T().setChoice(fromSrc, 'wallet');
    if (b === 'btc') T().setChoice(toSrc, 'bitcoin');
    else if (toSrc.dataset.value === 'bitcoin' || (toSrc.dataset.value === 'chain' && b !== 'tac')) T().setChoice(toSrc, on ? 'pool' : 'wallet');
    if (!on && toSrc.dataset.value !== 'wallet' && toSrc.dataset.value !== 'bitcoin') T().setChoice(toSrc, 'wallet');
    guard = false;
    $('[data-role="quick"]', sw).innerHTML = chips(a);
    $('[data-role="hint"]', sw).textContent = on ? 'Private: nothing links the two sides.' : 'Best onchain price. Turn on Swap privately to hide where it goes.';
    $('[data-role="priv-line"]', sw).textContent = on ? 'your wallet and the address are not linked' : 'a public route, seen onchain';
    const btcSide = a === 'btc' || b === 'btc', other = a === 'btc' ? b : a;
    $('[data-role="route"]', sw).textContent = btcSide ? (other === 'tac' ? 'Bitcoin order book' : 'BTC and ETH swap, 15 to 30 min') : on ? 'Confidential AMM' : 'Best onchain price';
    $('[data-role="gas"]', sw).textContent = on || btcSide ? 'Paid by the relay' : 'Ethereum gas, from your wallet';
    quote();
  }
  /* the amount you get, estimated from public prices; the signed quote comes from tacit.finance */
  function quote() {
    const v = parseFloat(payIn.value) || 0, pa = T().usdOf(pay.dataset.asset), pb = T().usdOf(get.dataset.asset);
    $('[data-role="quote"]', sw).hidden = !(v > 0);
    getIn.value = v > 0 && pa && pb ? T().fmtNum((v * pa) / pb).replace(/,/g, '') : '';
    T().usdLine(get.closest('.fld'));
    const ra = T().assets[pay.dataset.asset].sym, rb = T().assets[get.dataset.asset].sym;
    $('[data-role="rate"]', sw).textContent = pa && pb ? `1 ${ra} ≈ ${T().fmtNum(pa / pb)} ${rb}` : 'Live on tacit.finance';
  }
  sw.addEventListener('tacit:pick', swapSync);
  sw.addEventListener('tacit:flip', swapSync);
  sw.addEventListener('tacit:choose', (e) => {
    if (guard) return;
    if (e.target === toSrc && e.detail.value === 'chain' && get.dataset.asset !== 'tac') T().assetBtn(get, 'tac');
    if (e.target === fromSrc && e.detail.value === 'chain' && pay.dataset.asset !== 'tac') T().assetBtn(pay, 'tac');
    if ((e.target === toSrc && ['pool', 'chain'].includes(e.detail.value)) || (e.target === fromSrc && ['pool', 'chain'].includes(e.detail.value))) priv.checked = true;
    swapSync();
  });
  priv.addEventListener('change', swapSync);
  payIn.addEventListener('input', quote);
  document.addEventListener('tacit:prices', quote);

  /* ---------- shield ---------- */
  const sh = $('[data-role="shield"]');
  const shAb = $('.ab', sh), into = $('[data-role="into"]', sh), dest = $('[data-role="dest"]', sh);
  let dir = 'in';
  function shieldSync() {
    $$('[data-dir]', sh).forEach((r) => (r.hidden = r.dataset.dir !== dir));
    $('[data-role="amt-l"]', sh).textContent = dir === 'in' ? 'You shield' : 'You take out';
    shAb.dataset.chain = dir === 'in' ? 'Wallet' : 'Private';
    T().assetBtn(shAb, shAb.dataset.asset);
    $('[data-role="fee"]', sh).textContent = dir === 'in' ? 'None' : 'From 0.1%';
    $('[data-role="to"]', sh).hidden = !(dir === 'out' && dest.dataset.value === 'other');
    const go = $('.go', sh);
    go.dataset.action = dir === 'in' ? 'Shield' : 'Take out';
    goText(go, dir === 'in' ? 'Sign in to shield' : 'Sign in to take out', 'Review');
  }
  sh.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="dir"]')) { dir = e.detail.value; shieldSync(); } });
  sh.addEventListener('tacit:choose', (e) => {
    if (e.target === into && e.detail.value === 'chain' && shAb.dataset.asset !== 'tac') T().assetBtn(shAb, 'tac');
    shieldSync();
  });
  sh.addEventListener('tacit:pick', (e) => { if (e.detail.id !== 'tac' && into.dataset.value === 'chain') T().setChoice(into, 'pool'); });

  /* ---------- bridge ---------- */
  const br = $('[data-role="bridge"]');
  const [from, to] = $$('.rp.chain', br);
  const brAb = $('.ab', br);
  const speedRow = $('[data-role="speed"]', br), speedSeg = $('[data-role="speed-seg"]', br);
  let speed = 'std', bguard = false;
  function setSpeed(v) {
    speed = v;
    $$('button', speedSeg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  }
  function bridgeSync() {
    const inbound = from.dataset.value === 'bitcoin';
    const fastOk = inbound && brAb.dataset.asset === 'tac';
    speedRow.hidden = !fastOk;
    if (!fastOk) setSpeed('std');
    const fast = speed === 'fast';
    $('[data-role="arrives"]', br).textContent = inbound ? 'Private, on Ethereum' : 'At your Bitcoin address';
    $('[data-role="time"]', br).textContent = fast ? 'Minutes' : inbound ? 'A few hours' : 'A few hours, at most a day';
    $('[data-role="fee"]', br).textContent = fast ? 'Provider fee, 0 to 5%' : inbound ? 'Bitcoin network fee, in sats' : 'None, the relay pays';
    $('[data-role="time-tip"]', br).dataset.tip = inbound
      ? 'Waits for 24 Bitcoin confirmations, then one proof is checked on Ethereum. No multisig, federation or attestors.'
      : 'Burned on Ethereum, proven for Bitcoin, then sent to your address. Going to Bitcoin needs at least 20 TAC, 10 cUSD or 1,000 sats of cBTC.';
    brAb.dataset.chain = inbound ? 'Bitcoin' : 'Private, Ethereum';
    T().assetBtn(brAb, brAb.dataset.asset);
  }
  br.addEventListener('tacit:choose', (e) => {
    if (bguard) return;
    const me = e.target, other = me === from ? to : from;
    if (me.classList.contains('chain') && other.dataset.value === me.dataset.value) {
      bguard = true; T().setChoice(other, me.dataset.value === 'bitcoin' ? 'ethereum' : 'bitcoin'); bguard = false;
    }
    bridgeSync();
  });
  br.addEventListener('tacit:pick', bridgeSync);
  br.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="speed-seg"]')) { speed = e.detail.value; bridgeSync(); } });

  /* ---------- small dialogs ---------- */
  const addr = (a) => `<button type="button" class="addr" data-copy="${a}" title="Copy"><span>${a.slice(0, 26)}</span><span>${a.slice(26)}</span></button>`;
  const OPEN = {
    contracts: () => T().dialog('Contracts', `<dl class="rows">
        <div><dt>Confidential pool</dt><dd>${addr('0x000000000Ed1eabD231Be41d93b719056F7febFC')}</dd></div>
        <div><dt>TAC on Ethereum</dt><dd>${addr('0xA1313eb9f3A445606D9583bcAc3ebeB56a858279')}</dd></div></dl>`),
    notes: () => T().dialog('Your Bitcoin notes', T().session.in
      ? `<div class="empty"><div class="empty-art" data-ascii="mark" data-ascii-size="7" aria-hidden="true"></div><b>No notes on Bitcoin yet</b><p>TAC you hold on Bitcoin shows here, note by note, ready to bridge, merge or split.</p></div>`
      : `<div class="empty"><div class="empty-art" data-ascii="mark" data-ascii-size="7" aria-hidden="true"></div><b>Sign in to see your notes</b><p>Bridge, merge or split the TAC you hold on Bitcoin.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
    moving: () => T().dialog('Bridges under way', `<div class="empty"><b>Nothing under way</b><p>A bridge in progress shows here, with a way to finish it or take it back if it stops.</p></div>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (!b || !OPEN[b.dataset.open]) return;
    OPEN[b.dataset.open]();
    window.TacitAscii?.boot?.();
  });

  /* ---------- presets from old addresses (?a=tac, ?speed=fast, ?notes=1, ?from=btc&to=eth) ---------- */
  document.addEventListener('tacit:view', (e) => {
    const { page: pk, view, q } = e.detail;
    if (pk !== 'trade' || !q) return;
    if (view === 'swap' && q.get('from')) { T().assetBtn(pay, q.get('from')); if (q.get('to')) T().assetBtn(get, q.get('to')); swapSync(); }
    if (view === 'shield' && q.get('a') === 'tac') { T().assetBtn(shAb, 'tac'); T().setChoice(into, 'chain'); }
    if (view === 'bridge') {
      if (q.get('a')) { T().assetBtn(brAb, q.get('a')); }
      if (q.get('speed') === 'fast') { T().setChoice(from, 'bitcoin'); setSpeed('fast'); }
      bridgeSync();
      if (q.get('notes')) OPEN.notes();
    }
  });

  /* first paint */
  const boot = () => {
    T().setChoice(from, 'bitcoin'); T().setChoice(to, 'ethereum');
    swapSync(); shieldSync(); bridgeSync();
  };
  if (window.Tacit) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();

/* ---- earn ---- */
(() => {
  const page = document.querySelector('.page[data-page="earn"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const goText = (b, out, inn, act) => { b.dataset.out = out; b.dataset.in = inn; if (act) b.dataset.action = act; T().refreshGo(); };
  const show = (scope, attr, v) => $$(`[${attr}]`, scope).forEach((m) => (m.hidden = m.getAttribute(attr) !== v));

  /* stake */
  const st = $('[data-role="stake"]');
  st.addEventListener('tacit:seg', (e) => {
    const out = e.detail.value === 'out';
    $('[data-role="amt-l"]', st).textContent = out ? 'You unstake' : 'You stake';
    $('[data-role="fee"]', st).textContent = out ? '0.1% to leave' : 'A small margin to join';
    goText($('.go', st), out ? 'Sign in to unstake' : 'Sign in to stake', out ? 'Review unstake' : 'Review stake', out ? 'Unstake' : 'Stake');
  });

  /* add liquidity: what goes in follows the pool */
  const fm = $('[data-role="farm"]');
  const fab = $('[data-role="farm-ab"]', fm), frp = $('[data-role="farm-rp"]', fm);
  const IN = { 'teth-tac': ['eth,teth', 'eth'], 'teth-cusd': ['eth,teth', 'eth'], 'teth-cbtc': ['eth,teth', 'eth'], 'tac-eth': ['eth,tac', 'eth'], 'tace-eth': ['tace,eth', 'tace'], 'tacd-usdc': ['tacd,usdc', 'tacd'] };
  const QUICK = { eth: ['0.1', '0.5', '1'], teth: ['0.1', '0.5', '1'], tac: ['1000', '5000'], tace: ['0.1', '0.5'], tacd: ['100', '500'], usdc: ['100', '500'] };
  let fdir = 'in';
  function farmSync() {
    const f = frp.dataset.value, priv = f.startsWith('teth');
    fab.dataset.pick = IN[f][0];
    if (!IN[f][0].split(',').includes(fab.dataset.asset)) fab.dataset.asset = IN[f][1];
    fab.dataset.chain = fdir === 'out' ? (priv ? 'Private pool' : 'In the pool') : 'Ethereum';
    T().assetBtn(fab, fab.dataset.asset);
    $('[data-role="quick"]', fm).innerHTML = (QUICK[fab.dataset.asset] || []).map((v) => `<button type="button" data-fill="${v}">${Number(v).toLocaleString('en-US')}</button>`).join('') + '<button type="button" data-fill="Max">Max</button>';
    $('[data-role="paid"]', fm).textContent = priv ? 'wTAC, every second' : 'TAC, every second';
    $('[data-role="amt-l"]', fm).textContent = fdir === 'out' ? 'You withdraw' : 'You put in';
    goText($('.go', fm), fdir === 'out' ? 'Sign in to withdraw' : 'Sign in to add liquidity', 'Review', fdir === 'out' ? 'Withdraw' : 'Add liquidity');
  }
  fm.addEventListener('tacit:choose', farmSync);
  fm.addEventListener('tacit:pick', farmSync);
  fm.addEventListener('tacit:seg', (e) => { fdir = e.detail.value; farmSync(); });

  /* run a provider */
  const pv = $('[data-role="provide"]');
  pv.addEventListener('tacit:seg', (e) => {
    if (!e.target.closest('[data-role="svc"]')) return;
    const v = e.detail.value;
    show(pv, 'data-svc', v);
    $('[data-role="hint"]', pv).textContent = v === 'fast'
      ? 'You pay people TAC on Ethereum right away. Their TAC from Bitcoin comes to you when it lands, with your fee.'
      : 'You fill swaps between BTC and ETH for people, both ways, and keep a fee on each.';
  });

  /* claim rewards */
  const rw = $('[data-role="rewards"]');
  rw.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="mode"]')) show(rw, 'data-mode', e.detail.value); });

  /* on a phone, picking a way brings its box into view */
  document.addEventListener('tacit:view', (e) => {
    if (e.detail.page !== 'earn' || !e.detail.parts[1] || innerWidth > 1000) return;
    requestAnimationFrame(() => $('#er-act').scrollIntoView({ block: 'start' }));
  });

  /* lists */
  const OPEN = {
    mine: () => T().dialog('What you have earned', T().session.in
      ? `<div class="empty"><b>Nothing earned yet</b><p>Your stake, each pool you are in, what you earned as a provider and your claims show here.</p></div>`
      : `<div class="empty"><b>Sign in to see it</b><p>Your stake, your pools, provider fees and claims.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
    board: () => T().dialog('Leaderboard', `<div class="empty"><div class="empty-art" data-ascii="mark" data-ascii-size="7" aria-hidden="true"></div><b>Live on tacit.finance</b><p>The top 10 and your own place are read from the network. This preview has no data feed.</p></div>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) { OPEN[b.dataset.open](); window.TacitAscii?.boot?.(); }
  });

  const boot = () => farmSync();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- borrow ---- */
(() => {
  const page = document.querySelector('.page[data-page="borrow"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const pct = (x, d = 1) => (isFinite(x) ? (x * 100).toFixed(d).replace(/\.0+$/, '') + '%' : 'None');
  const usd = (x) => (isFinite(x) && x > 0 ? '$' + T().fmtUsd(x) : 'None');

  /* each market's terms, as deployed (CollateralEngine for BTC, TacVaults for TAC) */
  const MARKET = {
    btc: { coll: 'btc', debt: () => 'cusd', max: 1 / 1.5, liq: 1 / 1.3, warn: 1 / 1.75, fee: 0, min: 0, unit: 'BTC' },
    tac: { coll: 'tac', debt: (m) => $('[data-role="debt-ab"]', m.act).dataset.asset, max: 1 / 3.5, liq: 1 / 2, red: 1 / 4, warn: 1 / 4, fee: 0.01, min: { tacd: 100, tace: 0.04 }, unit: 'TAC' },
  };
  for (const k of Object.keys(MARKET)) {
    MARKET[k].act = $(`.box:not(.bw-pos) [data-market="${k}"]`) || $$(`[data-market="${k}"]`).find((n) => !n.classList.contains('bw-pos'));
    MARKET[k].pos = $(`.bw-pos[data-market="${k}"]`);
    MARKET[k].mode = 'borrow';
  }

  const num = (i) => parseFloat(i?.value) || 0;
  const setNum = (i, v) => { i.value = v > 0 ? String(+v.toPrecision(6)) : ''; };
  const zone = (m, ltv) => (ltv >= m.liq ? 'liq' : ltv >= m.warn ? 'warn' : '');
  function risk(m, ltv) {
    if (!(ltv > 0)) return ['', ''];
    if (ltv > m.max) return ['Over the maximum', 'liq'];
    if (m.red && ltv >= m.red) return ['Open to redemption', 'warn'];
    if (ltv >= m.warn) return ['High risk', 'warn'];
    if (ltv >= m.max * 0.6) return ['Medium risk', ''];
    return ['Low risk', ''];
  }

  /* everything the box and the panel show, from the two amounts and live prices */
  function sync(k, from) {
    const m = MARKET[k], act = m.act, pos = m.pos;
    const cIn = $('[data-role="coll"]', act), dIn = $('[data-role="debt"]', act), slide = $('[data-role="ltv-in"]', act);
    const debtId = m.debt(m), pc = T().usdOf(m.coll), pd = T().usdOf(debtId);
    const have = !!(pc && pd);
    const on = m.mode === 'borrow';
    const coll = on ? num(cIn) : 0, collUsd = coll * (pc || 0);
    const span = +$('[data-role="ltv"]', act).dataset.span;

    if (from === 'slide' && have) setNum(dIn, ((+slide.value / 1000) * m.max * collUsd) / pd);
    if (from && from.r && have) setNum(dIn, (collUsd / from.r) / pd / (1 + m.fee));
    const debt = on ? num(dIn) : 0;
    T().usdLine(cIn.closest('.fld')); T().usdLine(dIn.closest('.fld'));
    const total = debt * (1 + m.fee), debtUsd = total * (pd || 0);
    const ltv = have && collUsd > 0 ? debtUsd / collUsd : 0;
    if (from !== 'slide') slide.value = String(Math.round(Math.min(1, ltv / m.max) * 1000));
    slide.disabled = !(coll > 0 && have);

    /* the slider: the fill runs to where the loan stands, on a track that spans 0 to `span` loan to value */
    $('[data-role="fill"]', act).style.width = Math.min(100, (ltv / span) * 100) + '%';
    $('[data-role="ltv-v"]', act).textContent = pct(ltv);
    const [rl, rz] = risk(m, ltv), r = $('[data-role="risk"]', act);
    r.textContent = rl; r.dataset.z = rz;
    $$('[data-role="ratio"] button, [data-role="share"] button', act).forEach((b) => b.setAttribute('aria-pressed', 'false'));

    /* the max you can borrow on this collateral */
    const maxDebt = have ? (collUsd * m.max) / pd / (1 + m.fee) : 0;
    const mx = $('[data-max]', act);
    mx.textContent = 'Max ' + T().fmtNum(maxDebt);
    mx.dataset.v = String(maxDebt);

    /* rows under the slider */
    const liqPx = coll > 0 && debtUsd > 0 ? debtUsd / (coll * m.liq) : NaN;
    $('[data-role="liq"]', act).textContent = isFinite(liqPx) ? `${usd(liqPx)}, ${pct(1 - liqPx / pc, 0)} below` : 'None';
    if (k === 'btc') {
      const ws = T().usdOf('wsteth');
      $('[data-role="bond"]', act).textContent = coll > 0 && ws ? `${T().fmtNum((collUsd * 1.5) / ws)} wstETH` : 'None';
    } else {
      $('[data-role="fee"]', act).textContent = debt > 0 ? `${T().fmtNum(debt * m.fee)} ${T().assets[debtId].sym}, once` : '1%, once';
      const min = m.min[debtId];
      $('[data-role="min"]', pos).textContent = `${min} ${T().assets[debtId].sym}`;
    }

    /* the panel: what the loan becomes */
    const sym = T().assets[debtId].sym, z = zone(m, ltv);
    const put = (key, text, zz = '') => { const c = $(`[data-k="${key}"]`, pos); if (c) { c.textContent = text; c.dataset.z = zz; } };
    put('coll', `${T().fmtNum(coll)} ${m.unit}`);
    put('debt', `${T().fmtNum(total)} ${sym}`);
    put('ltv', pct(ltv), z);
    put('ratio', ltv > 0 ? pct(1 / ltv, 0) : 'None', z);
    put('liq', usd(liqPx), z);
    if (k === 'tac') {
      put('red', coll > 0 && debtUsd > 0 ? usd(debtUsd / (coll * m.red)) : 'None', ltv >= m.red ? 'warn' : '');
      const d0 = $('[data-k="debt0"]', pos); if (d0) d0.textContent = `0 ${sym}`;
    }
    /* the gauge: today's price on the right, the liquidation price marked, the room between them */
    const room = isFinite(liqPx) && pc ? Math.max(0, 1 - liqPx / pc) : NaN, w = (v) => Math.max(0, Math.min(100, v * 100)) + '%';
    $('[data-role="room-v"]', pos).textContent = isFinite(room) ? `${pct(room, 0)} fall` : 'None';
    $('[data-role="room-v"]', pos).dataset.z = isFinite(room) ? (room < 0.15 ? 'liq' : room < 0.3 ? 'warn' : '') : '';
    const liqW = isFinite(room) ? 1 - room : 0;
    if (k === 'tac') {
      const redPx = coll > 0 && debtUsd > 0 ? debtUsd / (coll * m.red) : NaN, redW = isFinite(redPx) ? Math.min(1, redPx / pc) : 0;
      $('[data-role="room-red"]', pos).style.width = w(liqW);
      $('[data-role="room-amb"]', pos).style.width = w(Math.max(0, redW - liqW));
      $('[data-role="room-ok"]', pos).style.width = w(1 - Math.max(liqW, redW));
    } else {
      $('[data-role="room-red"]', pos).style.width = w(liqW);
      $('[data-role="room-ok"]', pos).style.width = w(1 - liqW);
    }
    if (!isFinite(room)) $$('.bw-room-bar i', pos).forEach((i) => (i.style.width = '0%'));
    $('[data-role="room-l"]', pos).textContent = isFinite(liqPx) ? `Liquidated at ${usd(liqPx)}` : 'Liquidation price';
    $('[data-role="room-r"]', pos).textContent = pc ? `${m.unit} now ${usd(pc)}` : 'Price now';
    $('[data-role="state"]', pos).textContent = coll > 0 || debt > 0 ? 'Preview' : k === 'btc' ? 'No loan yet' : 'No vault yet';
    $('[data-role="px"]', pos).textContent = pc ? `$${T().fmtUsd(pc)} a ${m.unit}` : loaded ? 'Unavailable here' : 'Loading';

    /* the button: an amount, then a debt within the maximum and above the smallest */
    const go = $('.go', act);
    if (m.mode === 'borrow') {
      const min = m.min && m.min[debtId];
      go.dataset.idle = !(coll > 0) ? 'Enter an amount' : !(debt > 0) ? 'Enter what you borrow' : ltv > m.max ? 'Over the maximum' : min && debt < min ? `At least ${min} ${sym}` : '';
      const idle = !!go.dataset.idle;
      go.classList.toggle('idle', idle);
      go.textContent = idle ? go.dataset.idle : T().session.in ? go.dataset.in : go.dataset.out;
    } else {
      delete go.dataset.idle;
      T().refreshGo();
    }
  }

  /* wiring, for each market */
  for (const k of Object.keys(MARKET)) {
    const m = MARKET[k], act = m.act;
    act.addEventListener('input', (e) => {
      if (e.target.matches('[data-role="ltv-in"]')) sync(k, 'slide');
      else if (e.target.matches('.fld-amt')) sync(k, 'type');
    });
    act.addEventListener('click', (e) => {
      const mx = e.target.closest('[data-max]');
      if (mx) { setNum($('[data-role="debt"]', act), +mx.dataset.v * 0.999999); sync(k, 'type'); return; }
      const f = e.target.closest('[data-fill]');
      if (f) requestAnimationFrame(() => sync(k, 'type'));
    });
    act.addEventListener('tacit:seg', (e) => {
      const g = e.target.closest('[data-role]');
      if (!g) return;
      const v = e.detail.value;
      if (g.dataset.role === 'mode') {
        m.mode = v;
        $$('[data-mode]', act).forEach((x) => (x.hidden = x.dataset.mode !== v));
        $('[data-role="ltv"]', act).hidden = v !== 'borrow';
        $$('[data-role="liq"], [data-role="bond"], [data-role="fee"]', act).forEach((d) => (d.closest('div').hidden = v !== 'borrow'));
        const go = $('.go', act);
        go.dataset.out = v === 'borrow' ? 'Sign in to borrow' : 'Sign in to repay';
        go.dataset.in = v === 'borrow' ? (k === 'btc' ? 'Review loan' : 'Review vault') : 'Review repayment';
        go.dataset.action = v === 'borrow' ? (k === 'btc' ? 'Lock and borrow' : 'Deposit and borrow') : 'Repay';
        const hint = $('[data-role="hint"]', act);
        if (hint) hint.textContent = v === 'borrow' ? 'Lock BTC at your own address, borrow private dollars.' : 'Repay the debt, then take your BTC back.';
        sync(k);
      }
      if (g.dataset.role === 'ratio') { sync(k, { r: +v }); setPressed(g, v); }
      if (g.dataset.role === 'share') {
        const s = $('[data-role="ltv-in"]', act);
        s.value = String(Math.round(+v * 1000));
        sync(k, 'slide'); setPressed(g, v);
      }
    });
    act.addEventListener('tacit:pick', () => {
      const ra = $('[data-role="repay-ab"]', act);
      if (ra) T().assetBtn(ra, m.debt(m));
      sync(k);
    });
  }
  const setPressed = (g, v) => $$('button', g).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));

  let loaded = false;
  document.addEventListener('tacit:prices', () => { loaded = true; sync('btc'); sync('tac'); });
  document.addEventListener('tacit:session', () => { sync('btc'); sync('tac'); });
  document.addEventListener('tacit:view', (e) => { if (e.detail.page === 'borrow') { sync('btc'); sync('tac'); } });

  /* the panel's lists and how each market works */
  const steps = (rows) => `<dl class="rows steps">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  const OPEN = {
    loans: () => T().dialog('Your loans', T().session.in
      ? `<div class="empty"><b>No locks or loans yet</b><p>Each lock shows its next step here: post the bond, mint cBTC, borrow, repay, take your BTC back.</p></div>`
      : `<div class="empty"><b>Sign in to see your loans</b><p>Each lock, its bond, its debt and its liquidation price.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
    vault: () => T().dialog('Your vault', T().session.in
      ? `<div class="empty"><b>Nothing deposited yet</b><p>Your collateral, debt, ratio and liquidation price show here once you put up TAC.</p></div>`
      : `<div class="empty"><b>Sign in to see your vault</b><p>Collateral, debt, ratio and liquidation price.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
    'how-btc': () => T().dialog('Borrowing against BTC', `
      <p class="dlg-lead">A collateralised debt position: your BTC backs private dollars, and stays at your own address the whole time.</p>
      ${steps([
        ['Lock', 'BTC goes to a Taproot address only you can spend from'],
        ['Bond', 'wstETH worth 1.5x the lock, so spending it would cost more than it gains'],
        ['Mint', 'The pool mints as much cBTC as you locked'],
        ['Borrow', 'cUSD against the cBTC, up to 66.7% of its value'],
        ['Repay', 'Burn the cUSD, then the cBTC, and your lock and bond come back'],
      ])}
      <p class="dlg-lead">Under 130% collateral, anyone can repay the debt and take the cBTC. Liquidations wait 6 hours after a price feed changes, so a feed glitch cannot liquidate you at once.</p>`),
    'how-tac': () => T().dialog('Borrowing against TAC', `
      <p class="dlg-lead">A vault: put up TAC, borrow TACD (dollars) or TACE (ether). No interest, one 1% fee when you borrow.</p>
      ${steps([
        ['Over 400%', 'Safe from redemption'],
        ['Under 400%', 'Open to redemption: a TACD or TACE holder can swap it for your TAC at its price, and your debt falls by as much'],
        ['Under 350%', 'No new borrowing, no TAC out'],
        ['Under 200%', 'Auctioned for an hour; only you can bid for the first 30 minutes'],
      ])}
      <p class="dlg-lead">The price comes from the TAC pools over several hours, so a brief dip does not liquidate you. Parameter changes are announced 2 to 3 days ahead.</p>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) OPEN[b.dataset.open]();
  });

  const boot = () => { sync('btc'); sync('tac'); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- tac ---- */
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

/* ---- etch ---- */
(() => {
  const page = document.querySelector('.page[data-page="etch"]');
  if (!page) return;
  const v = page.querySelector('[data-role="create"]');
  v.addEventListener('tacit:seg', (e) => {
    if (e.target.closest('[data-role="chain"]')) v.querySelector('[data-role="mode"]').hidden = e.detail.value !== 'bitcoin';
  });
})();

/* ---- build ---- */
(() => {
  const page = document.querySelector('.page[data-page="build"]');
  if (!page) return;
  const v = page.querySelector('[data-role="crowd"]');
  v.addEventListener('tacit:choose', (e) => {
    const eco = e.detail.value === 'ecosystem';
    v.querySelector('[data-list="ecosystem"]').hidden = !eco;
    v.querySelector('[data-list="other"]').hidden = eco;
  });
})();

/* ---- assets ---- */
(() => {
  const page = document.querySelector('.page[data-page="assets"]');
  if (!page) return;
  const q = page.querySelector('[data-role="q"]');
  const rows = [...page.querySelectorAll('[data-q]')];
  q.addEventListener('input', () => {
    const t = q.value.trim().toLowerCase();
    let n = 0;
    rows.forEach((r) => { const on = !t || r.dataset.q.includes(t); r.hidden = !on; n += on; });
    page.querySelector('[data-role="none"]').hidden = n > 0;
  });
})();
