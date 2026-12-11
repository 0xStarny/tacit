/* Product, direction 6: a strip of actions along the top of one panel, the picked one below it: what it does on the
   left, the app's own fields on the right. It moves on by itself until the visitor points at it or picks one.
   The farm line reads what the farms pay a day from tacit.finance's public API, and keeps its plain words if that fails. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#actions > .v[data-v="6"]');
  if (!D || !root) return;
  D.tabs(root.querySelector('.a6-tabs'), [...root.querySelectorAll('.a6-p')], { every: 7000, area: root.querySelector('.a6-panel') });

  fetch('https://api.tacit.finance/farm/program?network=mainnet').then((r) => (r.ok ? r.json() : null)).then((j) => {
    const n = parseFloat(j && j.epoch && j.epoch.active ? j.epoch.ratePerDayTac : '');
    const dd = root.querySelector('[data-live="apr"]');
    if (dd && n > 0) dd.textContent = Math.round(n).toLocaleString('en-US') + ' TAC a day, read now';
  }).catch(() => {});
})();
