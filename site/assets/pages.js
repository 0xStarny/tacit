/* ---- portfolio ---- */
(() => {
  const page = document.querySelector('.page[data-page="portfolio"]');
  if (!page) return;
  const T = () => window.Tacit;
  const OPEN = {
    activity: () => T().dialog('Activity', `<div class="empty"><b>Nothing yet</b><p>Swaps, payments, bridges and proofs show here as they move. Kept in this browser only; your balances never depend on it.</p></div>`),
    positions: () => T().dialog('Positions', `<div class="empty"><b>No liquidity, farm or loan yet</b><p>What you put to work shows here.</p><div class="dlg-acts"><a class="btn btn-line btn-sm" href="#/earn/farm" data-close>Farm</a><a class="btn btn-line btn-sm" href="#/borrow" data-close>Borrow</a></div></div>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) OPEN[b.dataset.open]();
  });
})();

/* ---- trade ---- */
(() => {
  const page = document.querySelector('.page[data-page="trade"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const goText = (b, out, inn) => { b.dataset.out = out; b.dataset.in = inn; b.textContent = T().session.in ? inn : out; };
  const ring = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 16h12" stroke="var(--signal)" stroke-width="2.4" stroke-linecap="round"/></svg>';

  /* ---------- swap ---------- */
  const sw = $('[data-role="swap"]');
  const pay = $('[data-role="pay"]', sw), get = $('[data-role="get"]', sw);
  const lands = $('[data-role="lands"]', sw), landsBtn = $('.rp', lands);
  const LANDS = { pool: 'Private', chain: 'Tacit chain', pay: 'Pay pool', wallet: 'Ethereum', other: 'Ethereum' };
  function swapSync() {
    const a = pay.dataset.asset, b = get.dataset.asset;
    const btcSide = a === 'btc' || b === 'btc';
    const other = a === 'btc' ? b : a;
    let route = 'Confidential AMM';
    if (btcSide && other === 'tac') route = 'Bitcoin order book';
    else if (btcSide) route = 'BTC and ETH swap, 15 to 30 min';
    $('[data-role="route"]', sw).textContent = route;
    lands.hidden = b === 'btc';
    $('[data-role="to"]', sw).hidden = b === 'btc' || landsBtn.dataset.value !== 'other';
    pay.dataset.chain = a === 'btc' ? 'Bitcoin' : 'Ethereum';
    get.dataset.chain = b === 'btc' ? 'Bitcoin' : LANDS[landsBtn.dataset.value] || 'Private';
    [pay, get].forEach((x) => window.Tacit.assetBtn(x, x.dataset.asset));
  }
  sw.addEventListener('tacit:pick', swapSync);
  sw.addEventListener('tacit:flip', swapSync);
  sw.addEventListener('tacit:choose', swapSync);
  sw.addEventListener('input', (e) => {
    if (!e.target.matches('.fld-amt')) return;
    $('[data-role="rate"]', sw).textContent = parseFloat(e.target.value) > 0 ? 'Live on tacit.finance' : 'Enter an amount';
  });

  /* ---------- shield ---------- */
  const sh = $('[data-role="shield"]');
  const shAb = $('.ab', sh), into = $('[data-role="into"]', sh), dest = $('[data-role="dest"]', sh);
  let dir = 'in';
  function shieldSync() {
    $$('[data-dir]', sh).forEach((r) => (r.hidden = r.dataset.dir !== dir));
    $('[data-role="amt-l"]', sh).textContent = dir === 'in' ? 'You shield' : 'You take out';
    shAb.dataset.chain = dir === 'in' ? 'Your wallet' : 'Private';
    T().assetBtn(shAb, shAb.dataset.asset);
    $('[data-role="fee"]', sh).textContent = dir === 'in' ? 'None' : 'From 0.1%';
    $('[data-role="to"]', sh).hidden = !(dir === 'out' && dest.dataset.value === 'other');
    const go = $('.go', sh);
    goText(go, dir === 'in' ? 'Sign in to shield' : 'Sign in to take out', 'Review');
    go.dataset.action = dir === 'in' ? 'Shield' : 'Take out';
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
  let speed = 'std', guard = false;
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
    brAb.dataset.chain = inbound ? 'Bitcoin' : 'Ethereum';
    T().assetBtn(brAb, brAb.dataset.asset);
  }
  br.addEventListener('tacit:choose', (e) => {
    if (guard) return;
    const me = e.target, other = me === from ? to : from;
    if (me.classList.contains('chain') && other.dataset.value === me.dataset.value) {
      guard = true; T().setChoice(other, me.dataset.value === 'bitcoin' ? 'ethereum' : 'bitcoin'); guard = false;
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

/* ---- pay ---- */
(() => {
  const page = document.querySelector('.page[data-page="pay"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;

  /* ---------- send: quick amounts and rows follow the asset ---------- */
  const QUICK = { eth: ['0.1', '0.5', '1'], tac: ['500', '1000'], btc: ['0.005', '0.01'], cusd: ['100', '500'], usdc: ['25', '100'], usdt: ['25', '100'] };
  const send = $('[data-role="send"]');
  const ab = $('.ab', send), quick = $('[data-role="quick"]', send), fromRp = $('[data-role="from-rp"]', send);
  function sendSync() {
    const a = ab.dataset.asset, btc = a === 'btc';
    quick.innerHTML = (QUICK[a] || []).map((v) => `<button type="button" data-fill="${v}">${Number(v).toLocaleString('en-US')}</button>`).join('');
    $('[data-role="from"]', send).hidden = btc;
    $('[data-role="on"]', send).hidden = btc || fromRp.dataset.value !== 'pay';
    $('[data-role="btc"]', send).hidden = !btc;
    $('[data-role="to"]', send).placeholder = btc ? 'tacit1..., sp1... or bc1...' : 'tacit1..., name.wei or 0x...';
    ab.dataset.chain = btc ? 'Bitcoin' : fromRp.dataset.value === 'wallet' ? 'Ethereum' : 'Private';
    T().assetBtn(ab, a);
  }
  send.addEventListener('tacit:pick', (e) => {
    if (e.detail.id !== 'tac' && fromRp.dataset.value === 'chain') T().setChoice(fromRp, 'pay');
    sendSync();
  });
  send.addEventListener('tacit:choose', (e) => {
    if (e.target === fromRp && e.detail.value === 'chain' && ab.dataset.asset !== 'tac') T().assetBtn(ab, 'tac');
    sendSync();
  });

  /* ---------- claim link: leave or claim ---------- */
  const link = $('[data-role="link"]');
  link.addEventListener('tacit:seg', (e) => {
    if (!e.target.closest('[data-role="mode"]')) return;
    $$('[data-mode]', link).forEach((m) => (m.hidden = m.dataset.mode !== e.detail.value));
  });

  /* ---------- lists kept in this browser ---------- */
  const OPEN = {
    recent: () => T().dialog('Recent payments', `<div class="empty"><b>No payments yet</b><p>Kept in this browser only. Your balances never depend on it.</p></div>`),
    links: () => T().dialog('Links you made', `<div class="empty"><b>No links yet</b><p>Links you make here stay listed so you can copy them again or take the TAC back.</p></div>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) OPEN[b.dataset.open]();
  });

  const boot = () => sendSync();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- earn ---- */
(() => {
  const page = document.querySelector('.page[data-page="earn"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const goText = (b, out, inn, act) => { b.dataset.out = out; b.dataset.in = inn; if (act) b.dataset.action = act; b.textContent = T().session.in ? inn : out; };
  const modes = (scope, v) => $$('[data-mode]', scope).forEach((m) => (m.hidden = m.dataset.mode !== v));

  /* stake */
  const st = $('[data-role="stake"]');
  st.addEventListener('tacit:seg', (e) => {
    const out = e.detail.value === 'out';
    $('[data-role="amt-l"]', st).textContent = out ? 'You unstake' : 'You stake';
    $('[data-role="fee"]', st).textContent = out ? '0.1%' : 'Small margin to join';
    goText($('.go', st), out ? 'Sign in to unstake' : 'Sign in to stake', out ? 'Review unstake' : 'Review stake', out ? 'Unstake' : 'Stake');
  });

  /* farm */
  const fm = $('[data-role="farm"]');
  const fab = $('[data-role="farm-ab"]', fm), frp = $('[data-role="farm-rp"]', fm);
  const IN = { 'teth-tac': ['eth,teth', 'eth'], 'teth-cusd': ['eth,teth', 'eth'], 'teth-cbtc': ['eth,teth', 'eth'], 'tac-eth': ['eth,tac', 'eth'], 'tace-eth': ['tace,eth', 'tace'], 'tacd-usdc': ['tacd,usdc', 'tacd'] };
  let fdir = 'in';
  function farmSync() {
    const f = frp.dataset.value, priv = f.startsWith('teth');
    fab.dataset.pick = IN[f][0];
    if (!IN[f][0].split(',').includes(fab.dataset.asset)) fab.dataset.asset = IN[f][1];
    fab.dataset.chain = fdir === 'out' ? (priv ? 'Private' : 'In the farm') : 'Ethereum';
    T().assetBtn(fab, fab.dataset.asset);
    $('[data-role="paid"]', fm).textContent = priv ? 'wTAC, every second' : 'TAC, every second';
    $('[data-role="amt-l"]', fm).textContent = fdir === 'out' ? 'You withdraw' : 'You put in';
    goText($('.go', fm), fdir === 'out' ? 'Sign in to withdraw' : 'Sign in to farm', 'Review', fdir === 'out' ? 'Withdraw' : 'Farm');
  }
  fm.addEventListener('tacit:choose', farmSync);
  fm.addEventListener('tacit:seg', (e) => { fdir = e.detail.value; farmSync(); });

  /* provide */
  const pv = $('[data-role="provide"]');
  pv.addEventListener('tacit:choose', (e) => {
    if (!e.target.matches('[data-role="svc"]')) return;
    $$('[data-svc]', pv).forEach((g) => (g.hidden = g.dataset.svc !== e.detail.value));
  });

  /* rewards */
  const rw = $('[data-role="rewards"]');
  rw.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="mode"]')) modes(rw, e.detail.value); });

  /* lists */
  const OPEN = {
    farms: () => T().dialog('Your farms', `<div class="empty"><b>No farms yet</b><p>Each farm you join shows here with what it has earned, ready to harvest or withdraw.</p></div>`),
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
  const T = () => window.Tacit;

  /* against TAC: borrow, or repay and take TAC back */
  const v = $('[data-role="tac"]');
  const ab1 = $('[data-role="ab1"]', v), ab2 = $('[data-role="ab2"]', v);
  v.addEventListener('tacit:seg', (e) => {
    if (!e.target.closest('[data-role="dir"]')) return;
    const repay = e.detail.value === 'repay';
    $('[data-role="l1"]', v).textContent = repay ? 'You repay' : 'You put up';
    $('[data-role="l2"]', v).textContent = repay ? 'You take back' : 'You borrow';
    const debt = ab2.dataset.asset;
    ab1.dataset.pick = repay ? 'tacd,tace' : 'tac'; ab2.dataset.pick = repay ? 'tac' : 'tacd,tace';
    T().assetBtn(ab1, repay ? debt : 'tac'); T().assetBtn(ab2, repay ? 'tac' : (ab1.dataset.asset === 'tac' ? 'tacd' : ab1.dataset.asset));
    $('[data-role="close"]', v).hidden = !repay;
    const go = $('.go', v);
    go.dataset.out = repay ? 'Sign in to repay' : 'Sign in to borrow';
    go.dataset.action = repay ? 'Repay' : 'Borrow';
    go.textContent = T().session.in ? go.dataset.in : go.dataset.out;
  });

  const OPEN = {
    loans: () => T().dialog('Your loans', `<div class="empty"><b>No locks or loans yet</b><p>Each lock shows its next step here: post the bond, mint cBTC, borrow, repay, take your BTC back.</p></div>`),
    vault: () => T().dialog('Your vault', T().session.in
      ? `<div class="empty"><b>Nothing deposited yet</b><p>Your collateral, debt, ratio and liquidation price show here once you put up TAC.</p></div>`
      : `<div class="empty"><b>Sign in to see your vault</b><p>Collateral, debt, ratio and liquidation price.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) OPEN[b.dataset.open]();
  });
})();

/* ---- tac ---- */
(() => {
  const page = document.querySelector('.page[data-page="tac"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const box = $('[data-role="trade"]');
  const pay = $('[data-role="pay"]', box), get = $('[data-role="get"]', box);
  const venue = $('[data-role="venue"]', box), order = $('[data-role="order"]', box);
  const quick = $('[data-role="quick"]', box), side = $('[data-role="side"]', box);
  const QUICK = { eth: ['0.05', '0.25', '1'], btc: ['0.001', '0.01'], tac: ['1000', '5000', '20000'] };
  let sell = false;

  function sync() {
    const other = venue.dataset.value === 'book' ? 'btc' : (sell ? get : pay).dataset.asset === 'btc' ? 'btc' : 'eth';
    const chain = other === 'btc' ? 'Bitcoin' : 'Ethereum';
    pay.dataset.pick = sell ? 'tac' : 'eth,btc'; get.dataset.pick = sell ? 'eth,btc' : 'tac';
    pay.dataset.chain = get.dataset.chain = chain;
    T().assetBtn(pay, sell ? 'tac' : other); T().assetBtn(get, sell ? other : 'tac');
    quick.innerHTML = (QUICK[pay.dataset.asset] || []).map((v) => `<button type="button" data-fill="${v}">${Number(v).toLocaleString('en-US')}</button>`).join('');
    $$('button', side).forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'sell') === sell)));
    $('[data-role="limit"]', box).hidden = order.dataset.value !== 'limit';
    $('[data-role="limit-unit"]', box).textContent = (other === 'btc' ? 'sats' : 'ETH') + ' per TAC';
    const go = $('.go', box);
    go.dataset.out = sell ? 'Sign in to sell' : 'Sign in to buy';
    go.dataset.in = sell ? 'Review sell' : 'Review buy';
    go.dataset.action = sell ? 'Sell TAC' : 'Buy TAC';
    go.textContent = T().session.in ? go.dataset.in : go.dataset.out;
  }
  box.addEventListener('tacit:seg', (e) => { if (e.target.closest('[data-role="side"]')) { sell = e.detail.value === 'sell'; sync(); } });
  box.addEventListener('tacit:flip', () => { sell = !sell; sync(); });
  box.addEventListener('tacit:pick', (e) => {
    if (e.detail.id === 'btc') T().setChoice(venue, 'book');
    else if (e.detail.id === 'eth' && venue.dataset.value === 'book') T().setChoice(venue, 'best');
    sync();
  });
  box.addEventListener('tacit:choose', sync);

  const boot = () => sync();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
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
