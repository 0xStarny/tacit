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
