/* Verify, product first: Copy puts an address on the clipboard and says so in place. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="1"]');
  if (!root) return;
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.f1-copy');
    if (!b) return;
    const done = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy'; }, 1400); };
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.v).then(() => done('Copied'), () => done('Not copied'));
    else done('Not copied');
  });
})();
