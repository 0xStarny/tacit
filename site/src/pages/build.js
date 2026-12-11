(() => {
  const page = document.querySelector('.page[data-page="build"]');
  if (!page) return;
  const v = page.querySelector('[data-role="crowd"]');
  v.addEventListener('tacit:choose', (e) => {
    const eco = e.detail.value === 'ecosystem';
    v.querySelector('[data-list="ecosystem"]').hidden = !eco;
    v.querySelector('[data-list="other"]').hidden = eco;
  });
})();
