(() => {
  const root = document.getElementById('verify');
  if (!root) return;
  // v2: the whole row opens its check; the link stays the keyboard target
  root.querySelectorAll('.vf2-row').forEach((row) => {
    const a = row.querySelector('.vf2-go');
    if (!a) return;
    row.style.cursor = 'pointer';
    row.addEventListener('click', (e) => {
      if (e.target.closest('a, button, code, .addr')) return;
      if (getSelection && String(getSelection()).length) return;
      window.open(a.href, '_blank', 'noopener');
    });
  });
})();
