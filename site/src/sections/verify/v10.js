/* Verify v10: the seal turns only while this proposal is shown and on screen; Copy puts the pool address on the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="10"]');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = false, seen = false;
  const sync = () => root.classList.toggle('c10-on', shown && seen && !reduce);
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === 'verify') shown = d.v == 10;
    else if (d.section === '*') shown = !root.hidden && root.offsetParent !== null;
    sync();
  });
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; sync(); }).observe(root);

  const copy = root.querySelector('[data-role="copy"]');
  const hex = root.querySelector('.c10-hex').textContent.trim();
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
})();
