/* Assets v4: live prices in the register (the app's own price read), and the exit fee row that is yours. */
(() => {
  const el = document.querySelector('#assets > .v[data-v="4"]');
  if (!el) return;
  const fmt = (v) => '$' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toPrecision(3));
  const paint = (p) => {
    el.querySelectorAll('[data-px]').forEach((c) => {
      const k = c.dataset.px, v = k === 'cusd' ? (p && p.usd) : (p && p[k]);
      c.textContent = v > 0 ? fmt(v) : 'Not available';
    });
  };
  paint({ usd: 1 });
  el.querySelectorAll('[data-px]').forEach((c) => { if (c.dataset.px !== 'cusd') c.textContent = 'Reading'; });
  const T = window.Tacit;
  if (T && T.px && T.px()) paint(T.px());
  else if (T && T.prices) T.prices().then(paint, () => paint({ usd: 1 }));
  document.addEventListener('tacit:prices', (e) => paint(e.detail));

  const inp = el.querySelector('#as4-in');
  const rows = [...el.querySelectorAll('.as4-tiers tbody tr')];
  if (!inp) return;
  /* on the document, after the kit has cleaned the field */
  document.addEventListener('input', (e) => {
    if (e.target !== inp) return;
    const raw = inp.value.trim(), v = parseFloat(raw);
    let mine = null;
    if (raw !== '' && v >= 0) rows.forEach((r) => { if (v >= +r.dataset.min) mine = r; });
    rows.forEach((r) => r.classList.toggle('on', r === mine));
  });
})();
