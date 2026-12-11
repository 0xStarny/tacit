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
