/* Product v11: fills each tile with the app's own glyph. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="11"]');
  if (!root || !window.Tacit?.svg) return;
  root.querySelectorAll('.a11-g[data-g]').forEach((el) => { el.innerHTML = Tacit.svg(el.dataset.g); });
})();
