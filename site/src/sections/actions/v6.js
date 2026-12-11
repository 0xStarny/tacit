/* Product, direction 6: a strip of actions along the top of one panel, the picked one below it: what it does on the
   left, one of the app's fields on the right. Only the visitor switches tabs. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#actions > .v[data-v="6"]');
  if (!D || !root) return;
  D.tabs(root.querySelector('.a6-tabs'), [...root.querySelectorAll('.a6-p')], { area: root.querySelector('.a6-panel') });
})();
