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
