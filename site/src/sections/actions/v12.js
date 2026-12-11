/* Product v12: the action bar. Pointer or focus picks an action: the ink plate slides to it and its line is written
   under the bar. Nothing changes by itself. On touch screens the first tap picks, the link under the bar opens. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="12"]');
  if (!root) return;
  const nav = root.querySelector('.a12-acts');
  const ind = root.querySelector('.a12-ind');
  const line = root.querySelector('.a12-line');
  const txt = root.querySelector('.a12-txt');
  const go = root.querySelector('.a12-go');
  const acts = [...root.querySelectorAll('.a12-a')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none)');
  if (window.Tacit?.svg) root.querySelectorAll('.a12-ic[data-g]').forEach((el) => { el.innerHTML = Tacit.svg(el.dataset.g); });

  let cur = 0, timer = 0, placed = false;

  function place(instant) {
    const a = acts[cur];
    if (!a.offsetWidth) return;
    if (instant) ind.style.transition = 'none';
    ind.style.width = a.offsetWidth + 'px';
    ind.style.height = a.offsetHeight + 'px';
    ind.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    if (instant) { ind.offsetWidth; ind.style.transition = ''; }
    placed = true;
  }

  function pick(i) {
    if (i === cur && placed) return;
    acts[cur].removeAttribute('aria-current');
    cur = i;
    acts[cur].setAttribute('aria-current', 'true');
    place(false);
    const a = acts[cur];
    const write = () => {
      txt.textContent = a.querySelector('.a12-d').textContent;
      go.href = a.getAttribute('href');
      go.textContent = 'Open ' + a.querySelector('.a12-n').textContent;
      line.classList.remove('is-swap');
    };
    clearTimeout(timer);
    if (reduce) write();
    else { line.classList.add('is-swap'); timer = setTimeout(write, 180); }
  }

  acts.forEach((a, i) => {
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(i); });
    a.addEventListener('focus', () => pick(i));
    a.addEventListener('click', (e) => { if (touch.matches && i !== cur) { e.preventDefault(); pick(i); } });
  });

  nav.classList.add('is-live');
  place(true);
  new ResizeObserver(() => place(true)).observe(nav);
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if (d.section === '*' || (d.section === 'actions' && +d.v === 12)) requestAnimationFrame(() => place(true));
  });
})();
