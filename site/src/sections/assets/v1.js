/* Assets, product first: live public prices in the portfolio rows (window.Tacit prices), the app's own action icons,
   and rows that open in place. One row open at a time. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#assets > .v[data-v="1"]');
  if (!D || !root) return;
  const $$ = (s) => [...root.querySelectorAll(s)];

  const T = window.Tacit;
  if (T && T.svg) $$('.s1-ic[data-svg]').forEach((s) => { s.innerHTML = T.svg(s.dataset.svg); });

  $$('.s1-item > .s1-r').forEach((b) => b.addEventListener('click', () => {
    const it = b.parentElement, open = !it.classList.contains('is-open');
    $$('.s1-item').forEach((x) => { x.classList.remove('is-open'); x.querySelector('.s1-r').setAttribute('aria-expanded', 'false'); });
    if (open) { it.classList.add('is-open'); b.setAttribute('aria-expanded', 'true'); }
  }));

  const asof = root.querySelector('[data-k="asof"]');
  D.onPrices((p) => {
    if (!p) return;
    let any = false;
    $$('.s1-px[data-px]').forEach((el) => {
      const k = el.dataset.px, v = k === 'usd' ? 1 : p[k];
      if (v > 0) { el.textContent = '$' + D.usd(v); any = true; }
    });
    if (any) asof.textContent = 'Prices read at ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ', CoinGecko and DexScreener';
  });
})();
