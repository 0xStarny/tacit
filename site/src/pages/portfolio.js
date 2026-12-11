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
