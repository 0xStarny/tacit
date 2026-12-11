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
