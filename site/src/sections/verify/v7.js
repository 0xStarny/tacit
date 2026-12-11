/* Verify v7: the sheen on None runs only while the ledger is on screen; Copy puts the pool address on the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="7"]');
  if (!root) return;
  const hex = root.querySelector('.l7-hex').textContent.trim();
  const copy = root.querySelector('[data-role="copy"]');
  let seen = false, shown = true;
  const sync = () => root.classList.toggle('l7-on', seen && shown);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }).observe(root);
  } else { seen = true; sync(); }
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === 'verify') { shown = d.v == 7; sync(); }
  });
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
})();
