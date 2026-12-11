/* Product, product first: a command palette over everything the app does. It types a few searches by itself
   until the visitor takes it over; arrows move, Enter opens the action in the app. The pane shows the app's menu art
   for the action, drawn in glyphs (window.Tacit.glyph), and a live figure where a public source has one. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#actions > .v[data-v="1"]');
  if (!D || !root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];

  const pal = $('.a1-pal'), q = $('.a1-q'), ghost = $('.a1-ghost'), ghostV = $('.a1-ghost-v'), count = $('.a1-count');
  const list = $('.a1-list'), none = $('.a1-none'), cv = $('.a1-art canvas');
  const items = $$('.a1-it'), groups = $$('.a1-g');
  const det = { t: $('.a1-d-t'), s: $('.a1-d-s'), where: $('[data-k="where"]'), hid: $('[data-k="hid"]'), liveR: $('[data-k="live-r"]'), liveL: $('[data-k="live-l"]'), live: $('[data-k="live"]'), go: $('.a1-d-go') };
  const FARM = 'https://api.tacit.finance/farm/program?network=mainnet';
  let sel = null, user = false, farm = 0;

  /* what a search matches: the title, the line, the place and a few words people use */
  const hay = new Map();
  let group = '';
  [...list.children].forEach((li) => {
    if (li.classList.contains('a1-g')) { group = li.textContent; return; }
    const a = li.querySelector('.a1-it');
    if (a) hay.set(a, (a.textContent + ' ' + (a.dataset.kw || '') + ' ' + group).toLowerCase());
  });
  items.forEach((a, i) => { a.id = 'a1-o' + i; a.tabIndex = -1; a.setAttribute('aria-selected', 'false'); });

  function filter(v) {
    const words = v.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let n = 0;
    items.forEach((a) => { const ok = words.every((w) => hay.get(a).includes(w)); a.parentElement.hidden = !ok; if (ok) n++; });
    groups.forEach((g) => {
      let el = g.nextElementSibling, any = false;
      while (el && !el.classList.contains('a1-g')) { if (!el.hidden && el.querySelector('.a1-it')) any = true; el = el.nextElementSibling; }
      g.hidden = !any;
    });
    none.hidden = n > 0;
    count.textContent = n === 1 ? '1 action' : n + ' actions';
    if (!sel || sel.parentElement.hidden) select(items.find((a) => !a.parentElement.hidden) || null);
    if (!words.length) list.scrollTop = 0;
  }

  const shown = () => items.filter((a) => !a.parentElement.hidden);
  function keep(a) {
    const lr = list.getBoundingClientRect(), ar = a.getBoundingClientRect();
    if (ar.top < lr.top + 6) list.scrollTop -= lr.top - ar.top + 6;
    else if (ar.bottom > lr.bottom - 6) list.scrollTop += ar.bottom - lr.bottom + 6;
  }
  function select(a, scroll) {
    if (sel === a) return;
    if (sel) sel.setAttribute('aria-selected', 'false');
    sel = a;
    if (!a) { q.removeAttribute('aria-activedescendant'); return; }
    a.setAttribute('aria-selected', 'true');
    q.setAttribute('aria-activedescendant', a.id);
    if (scroll) keep(a);
    det.t.textContent = a.querySelector('b').textContent;
    det.s.textContent = a.querySelector('span').textContent;
    det.where.textContent = a.dataset.where || '';
    det.hid.textContent = a.dataset.hid || '';
    det.go.href = a.getAttribute('href');
    live();
    art();
  }

  /* a figure read now from a public source, for the actions that have one */
  function live() {
    if (!sel) return;
    const kind = sel.dataset.live, p = D.px() || {};
    let label = 'Now', val = '';
    if (kind === 'rate' && p.eth > 0 && p.tac > 0) { label = 'Rate now'; val = '1 ETH = ' + D.num(p.eth / p.tac) + ' TAC'; }
    if (kind === 'cbtc' && p.btc > 0) { label = 'One cBTC now'; val = '1 BTC, $' + D.usd(p.btc); }
    if (kind === 'cusd' && p.btc > 0) { label = 'One locked BTC now'; val = 'Up to $' + D.usd(p.btc / 1.5) + ' cUSD'; }
    if (kind === 'fee' && p.satvb > 0) { label = 'Bitcoin fee now'; val = p.satvb + ' sat/vB'; }
    if (kind === 'farm' && farm > 0) { label = 'Paid to the farms now'; val = D.num(farm) + ' TAC a day'; }
    det.liveR.hidden = !val;
    det.liveL.textContent = label;
    det.live.textContent = val;
  }

  function art() {
    const T = window.Tacit;
    if (sel && T && T.glyph && cv.getBoundingClientRect().width) T.glyph(cv, sel.dataset.art || 'tac', true, 9);
  }
  document.addEventListener('tacit:theme', art);
  addEventListener('resize', () => requestAnimationFrame(art));

  D.onPrices(live);
  D.json(FARM).then((p) => {
    const e = p && p.epoch;
    if (e && e.active !== false && Number(e.ratePerDayTac) > 0) { farm = Number(e.ratePerDayTac); live(); }
  });

  function setQ(v) { q.value = v; ghostV.textContent = v; filter(v); }

  /* the visitor takes over: the palette stops typing and answers them */
  function take() {
    if (user) return;
    user = true;
    pal.classList.remove('is-auto');
    ghost.classList.remove('typing');
    if (scene) scene.restart();
  }
  q.addEventListener('focus', () => { take(); q.select(); });
  q.addEventListener('input', () => { take(); filter(q.value); });
  q.addEventListener('keydown', (e) => {
    const vis = shown(), i = vis.indexOf(sel);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!vis.length) return;
      const n = e.key === 'ArrowDown' ? Math.min(vis.length - 1, i + 1) : Math.max(0, i - 1);
      select(vis[n], true);
    } else if (e.key === 'Enter' && sel) {
      e.preventDefault();
      location.hash = sel.getAttribute('href');
    } else if (e.key === 'Escape') {
      setQ('');
    }
  });
  list.addEventListener('pointermove', (e) => {
    const a = e.target.closest('.a1-it');
    if (!a) return;
    take();
    select(a);
  });

  const QUERIES = ['swap', 'borrow', 'bitcoin', 'send privately'];
  async function type(c, word) {
    for (let j = 1; j <= word.length; j++) { await c.wait(95 + Math.random() * 85); setQ(word.slice(0, j)); }
  }
  async function erase(c) {
    for (let j = q.value.length - 1; j >= 0; j--) { await c.wait(38); setQ(q.value.slice(0, j)); }
  }

  const scene = D.scene('actions', async (c) => {
    requestAnimationFrame(art);
    if (user || c.reduce) return;
    pal.classList.add('is-auto');
    ghost.classList.add('typing');
    let i = 0;
    for (;;) {
      await c.wait(q.value ? 600 : 1100);
      await erase(c);
      await c.wait(420);
      await type(c, QUERIES[i % QUERIES.length]);
      const vis = shown();
      for (let k = 1; k < Math.min(vis.length, 3); k++) { await c.wait(1500); select(vis[k], true); }
      await c.wait(2400);
      i++;
    }
  });

  filter('');
  select(items[0]);
})();
