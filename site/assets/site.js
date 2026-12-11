/* Nav: takes the tone of what sits under it, a hairline once scrolled, a menu on phones. */
(() => {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  const menu = nav.querySelector('.nav-menu');
  menu?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? 'Close' : 'Menu';
  });
  nav.querySelectorAll('.nav-links a').forEach((a) => a.addEventListener('click', () => { nav.classList.remove('open'); if (menu) { menu.textContent = 'Menu'; menu.setAttribute('aria-expanded', 'false'); } }));

  let raf = 0;
  function tone() {
    raf = 0;
    nav.classList.toggle('scrolled', scrollY > 8);
    const y = nav.offsetHeight / 2;
    nav.style.pointerEvents = 'none';
    const under = document.elementFromPoint(innerWidth / 2, y + 1);
    nav.style.pointerEvents = '';
    const v = under && under.closest('[data-tone]');
    const t = v ? v.dataset.tone : 'paper';
    if (nav.dataset.tone !== t) nav.dataset.tone = t;
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(tone); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  document.addEventListener('tacit:tone', ask);
  tone();
})();
