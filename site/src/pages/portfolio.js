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
