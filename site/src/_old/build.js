(() => {
  // Papers: bring the row back to its first sheet whenever the variant is shown again.
  document.addEventListener('tacit:show', (e) => {
    if (e.detail.section !== 'build' || e.detail.v !== 3) return;
    const row = e.detail.el.querySelector('.bp-row');
    if (row) row.scrollLeft = 0;
  });
})();
