(() => {
  const sec = document.getElementById('privacy');
  if (!sec) return;

  /* v2: switch between what the chain shows and what your key opens */
  const lens = sec.querySelector('.pl');
  if (lens) {
    const btns = [...lens.querySelectorAll('.pl-switch button')];
    btns.forEach((b) => b.addEventListener('click', () => {
      lens.dataset.view = b.dataset.view;
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
  }
})();
