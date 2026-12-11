/* Proposal switcher: one variant per section, a small control on each section, a global panel.
   Keys: 1 / 2 / 3 switch the section most in view, H hides every control. Picks persist in localStorage and the URL. */
(() => {
  const KEY = 'tacit-picks-8';
  const HIDE = 'tacit-picks-hidden';
  const sections = [...document.querySelectorAll('.sec[data-section]')];
  if (!sections.length) return;

  let picks = {};
  try { picks = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { picks = {}; }
  const qs = new URLSearchParams(location.search);
  sections.forEach((s) => { const q = qs.get(s.dataset.section); if (q) picks[s.dataset.section] = +q; });

  const css = document.createElement('style');
  css.textContent = `
  .pk { position: absolute; top: calc(var(--nav-h) + 14px); right: 14px; z-index: 30; display: flex; align-items: center; gap: 2px;
    padding: 3px; border-radius: 7px; background: rgba(26,27,31,.92); color: #E4E4E1; font: 500 12px/1 var(--sans);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); box-shadow: 0 0 0 1px rgba(255,255,255,.08); }
  .sec:not(:first-of-type) .pk { top: 14px; }
  .pk span { padding: 0 8px 0 7px; opacity: .7; white-space: nowrap; }
  .pk button { width: 26px; height: 24px; border-radius: 5px; color: inherit; font: inherit; opacity: .75; }
  .pk button:hover { opacity: 1; background: rgba(255,255,255,.08); }
  .pk button[aria-pressed="true"] { background: #F7931A; color: #1C1204; opacity: 1; }
  .pk-g { position: fixed; right: 16px; bottom: 16px; z-index: 90; font: 500 13px/1.2 var(--sans); color: #E4E4E1; }
  .pk-g > button { height: 38px; padding: 0 14px; border-radius: 8px; background: rgba(26,27,31,.96); box-shadow: 0 0 0 1px rgba(255,255,255,.1); }
  .pk-p { position: absolute; right: 0; bottom: 46px; width: 268px; padding: 10px; border-radius: 10px; background: #1A1B1F; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 20px 40px -16px rgba(0,0,0,.5); }
  .pk-p[hidden] { display: none; }
  .pk-row { display: flex; align-items: center; gap: 4px; padding: 4px 2px; }
  .pk-row b { flex: 1; font-weight: 500; opacity: .85; cursor: pointer; }
  .pk-row button { width: 28px; height: 26px; border-radius: 5px; opacity: .7; }
  .pk-row button[aria-pressed="true"] { background: #F7931A; color: #1C1204; opacity: 1; }
  .pk-foot { display: flex; gap: 6px; margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,.1); }
  .pk-foot button { flex: 1; height: 32px; border-radius: 6px; background: rgba(255,255,255,.07); }
  .pk-foot button:hover { background: rgba(255,255,255,.13); }
  .pk button.nm, .pk-row button.nm { width: auto; padding: 0 8px; }
  .pk-p { width: 340px; }
  .pk-row { flex-wrap: wrap; }
  .pk-row b { flex: 1 0 100%; padding: 2px 2px 4px; }
  .pk-all { padding-bottom: 8px; margin-bottom: 4px; border-bottom: 1px solid rgba(255,255,255,.1); }
  .pk-tip { margin: 8px 2px 0; opacity: .5; font-size: 12px; font-weight: 400; }
  body.pk-off .pk, body.pk-off .pk-g { display: none; }
  @media (max-width: 640px) { .pk span { display: none; } }`;
  document.head.appendChild(css);

  const variantsOf = (s) => [...s.querySelectorAll(':scope > .v')];
  const def = (s) => +s.dataset.default || 1;
  const nums = (s) => variantsOf(s).map((v) => +v.dataset.v);
  const NAME = {};
  sections.forEach((s) => variantsOf(s).forEach((v) => { if (v.dataset.name) NAME[+v.dataset.v] = v.dataset.name; }));
  const label = (k) => NAME[k] || k;
  const btns = (s) => nums(s).map((k) => `<button type="button" data-n="${k}" aria-pressed="false" title="Proposal ${label(k)}"${NAME[k] ? ' class="nm"' : ''}>${label(k)}</button>`).join('');

  function show(s, n, quiet) {
    const vs = variantsOf(s);
    if (!vs.length) return;
    const ns = nums(s);
    if (!ns.includes(n)) n = ns.includes(def(s)) ? def(s) : ns[0];
    vs.forEach((v) => { v.hidden = +v.dataset.v !== n; });
    s.dataset.current = n;
    s.querySelectorAll('.pk button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.n === n)));
    panelRows.get(s)?.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.n === n)));
    picks[s.dataset.section] = n;
    const same = sections.every((x) => +x.dataset.current === n);
    document.querySelectorAll('.pk-all button').forEach((b) => b.setAttribute('aria-pressed', String(same && +b.dataset.n === n)));
    if (!quiet) save();
    const el = vs.find((v) => +v.dataset.v === n);
    document.dispatchEvent(new CustomEvent('tacit:show', { detail: { section: s.dataset.section, v: n, el } }));
    document.dispatchEvent(new CustomEvent('tacit:tone'));
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(picks)); } catch (e) {}
    const u = new URL(location.href);
    sections.forEach((s) => { const n = picks[s.dataset.section]; if (n && n !== def(s)) u.searchParams.set(s.dataset.section, n); else u.searchParams.delete(s.dataset.section); });
    history.replaceState(null, '', u);
  }

  // per-section control
  sections.forEach((s) => {
    const n = variantsOf(s).length;
    if (n < 2) return;
    const box = document.createElement('div');
    box.className = 'pk';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', `${s.dataset.label || s.dataset.section} proposals`);
    box.innerHTML = `<span>${s.dataset.label || s.dataset.section}</span>` + btns(s);
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(s, +b.dataset.n); });
    s.prepend(box);
  });

  // global panel
  const panelRows = new Map();
  const g = document.createElement('div');
  g.className = 'pk-g';
  g.innerHTML = `<div class="pk-p" hidden></div><button type="button" aria-expanded="false">Proposals</button>`;
  const panel = g.querySelector('.pk-p');
  sections.forEach((s) => {
    const n = variantsOf(s).length;
    if (n < 2) return;
    const row = document.createElement('div');
    row.className = 'pk-row';
    row.innerHTML = `<b>${s.dataset.label || s.dataset.section}</b>` + btns(s);
    row.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) show(s, +b.dataset.n);
      else if (e.target.closest('b')) s.scrollIntoView({ behavior: 'smooth' });
    });
    panel.appendChild(row);
    panelRows.set(s, row);
  });
  const total = Math.max(...sections.flatMap((s) => nums(s)));
  if (total > 1) {
    const all = document.createElement('div');
    all.className = 'pk-row pk-all';
    all.innerHTML = `<b>Whole page</b>` + Array.from({ length: total }, (_, i) => `<button type="button" data-n="${i + 1}" aria-pressed="false"${NAME[i + 1] ? ' class="nm"' : ''}>${label(i + 1)}</button>`).join('');
    all.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) sections.forEach((s) => show(s, +b.dataset.n)); });
    panel.prepend(all);
  }
  const foot = document.createElement('div');
  foot.className = 'pk-foot';
  foot.innerHTML = `<button type="button" data-a="copy">Copy link</button><button type="button" data-a="reset">Defaults</button><button type="button" data-a="hide">Hide</button>`;
  foot.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'copy') { navigator.clipboard?.writeText(location.href); e.target.textContent = 'Copied'; setTimeout(() => (e.target.textContent = 'Copy link'), 1200); }
    if (a === 'reset') sections.forEach((s) => show(s, def(s)));
    if (a === 'hide') toggleHide(true);
  });
  panel.appendChild(foot);
  const tip = document.createElement('p');
  tip.className = 'pk-tip';
  tip.textContent = 'Keys 1 to 7 switch the section in view. H hides these controls.';
  panel.appendChild(tip);
  const gb = g.querySelector(':scope > button');
  gb.addEventListener('click', () => { panel.hidden = !panel.hidden; gb.setAttribute('aria-expanded', String(!panel.hidden)); });
  document.body.appendChild(g);

  function toggleHide(force) {
    const off = force ?? !document.body.classList.contains('pk-off');
    document.body.classList.toggle('pk-off', off);
    try { localStorage.setItem(HIDE, off ? '1' : ''); } catch (e) {}
  }
  if (localStorage.getItem(HIDE) === '1' && !qs.has('controls')) document.body.classList.add('pk-off');

  function inView() {
    const mid = innerHeight * 0.42;
    return sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }) || sections[0];
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (/^[1-9]$/.test(e.key)) { const s = inView(); if (nums(s).includes(+e.key)) show(s, +e.key); }
    if (e.key === 'h' || e.key === 'H') toggleHide();
  });

  sections.forEach((s) => show(s, picks[s.dataset.section] || def(s), true));
  window.TacitPicks = { show: (key, n) => { const s = sections.find((x) => x.dataset.section === key); if (s) show(s, n); } };
})();
