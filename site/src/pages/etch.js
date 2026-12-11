(() => {
  const page = document.querySelector('.page[data-page="etch"]');
  if (!page) return;
  const v = page.querySelector('[data-role="create"]');
  v.addEventListener('tacit:seg', (e) => {
    if (e.target.closest('[data-role="chain"]')) v.querySelector('[data-role="mode"]').hidden = e.detail.value !== 'bitcoin';
  });
})();
