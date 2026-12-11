(() => {
  const page = document.querySelector('.page[data-page="assets"]');
  if (!page) return;
  const q = page.querySelector('[data-role="q"]');
  const rows = [...page.querySelectorAll('[data-q]')];
  q.addEventListener('input', () => {
    const t = q.value.trim().toLowerCase();
    let n = 0;
    rows.forEach((r) => { const on = !t || r.dataset.q.includes(t); r.hidden = !on; n += on; });
    page.querySelector('[data-role="none"]').hidden = n > 0;
  });
})();
