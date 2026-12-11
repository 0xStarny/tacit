/* Product v10: puts the app's own glyph at the end of each row; CSS draws it on hover or focus. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="10"]');
  if (!root || !window.Tacit?.svg) return;
  root.querySelectorAll('.a10-g[data-g]').forEach((el) => {
    el.innerHTML = Tacit.svg(el.dataset.g);
    el.querySelectorAll('svg > *').forEach((n) => n.setAttribute('pathLength', '1'));
  });
})();
