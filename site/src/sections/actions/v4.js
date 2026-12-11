/* Product v4: the segmented switch filters the ledger to what runs in one place. */
(() => {
  const box = document.querySelector('#actions > .v[data-v="4"] .ac4');
  if (!box) return;
  box.dataset.on = 'all';
  box.addEventListener('tacit:seg', (e) => {
    const on = (e.detail && e.detail.value) || 'all';
    box.dataset.on = on;
    box.querySelectorAll('tbody tr').forEach((tr) => { tr.hidden = on !== 'all' && !tr.dataset.on.split(' ').includes(on); });
  });
})();
