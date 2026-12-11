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
