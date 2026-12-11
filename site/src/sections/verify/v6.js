/* Verify v6: Copy puts the pool address on the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="6"]');
  if (!root) return;
  const copy = root.querySelector('[data-role="copy"]');
  const hex = root.querySelector('.a6v-hex').getAttribute('aria-label');
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy address'; }, 1600); }, () => {});
  });
})();
