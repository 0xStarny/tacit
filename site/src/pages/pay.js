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
