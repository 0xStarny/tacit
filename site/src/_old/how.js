(() => {
  const root = document.getElementById('how');
  if (!root) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v1 = root.querySelector('[data-v="1"]');
  const v2 = root.querySelector('[data-v="2"]');

  /* ---------- v2: the journey of a note ---------- */
  const stage = v2 && v2.querySelector('.hw2-stage');
  const note = stage && stage.querySelector('.hw2-note');
  const zBtc = stage && stage.querySelector('.hw2-btc');
  const zEth = stage && stage.querySelector('.hw2-eth');
  const tabs = v2 ? [...v2.querySelectorAll('.hw2-steps [role="tab"]')] : [];
  const texts = v2 ? [...v2.querySelectorAll('.hw2-t')] : [];
  // where the note rests at each step, in % of the stage
  const POS = [{ x: 14, y: 50 }, { x: 50, y: 34 }, { x: 86, y: 50 }, { x: 14, y: 50 }];
  const UP = 34, DOWN = 68, L = 28, R = 72;
  let step = 0, timer = 0, touched = false, anim = null;

  function route(a, b) {
    const A = POS[a], B = POS[b], pts = [A];
    const left = (p) => p.x < 30, right = (p) => p.x > 70;
    if (left(A) && right(B)) pts.push({ x: L, y: UP }, { x: R, y: UP });
    else if (right(A) && left(B)) pts.push({ x: R, y: DOWN }, { x: L, y: DOWN });
    else if (left(A) && !left(B)) pts.push({ x: L, y: UP });
    else if (!left(A) && !right(A) && right(B)) pts.push({ x: R, y: UP });
    else if (!left(A) && !right(A) && left(B)) pts.push({ x: L, y: UP });
    else if (right(A) && !right(B)) pts.push({ x: R, y: UP });
    pts.push(B);
    return pts;
  }

  function place(p) { note.style.left = p.x + '%'; note.style.top = p.y + '%'; }

  function go(n, user) {
    if (!v2) return;
    if (user) { touched = true; stopAuto(); }
    const from = step;
    step = n;
    tabs.forEach((t, i) => { const on = i === n; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    texts.forEach((t, i) => { t.hidden = i !== n; });
    const inBtc = n === 0 || n === 3, inEth = n === 2;
    zBtc.classList.toggle('on', inBtc);
    zEth.classList.toggle('on', inEth);
    if (!note) return;
    if (anim) { anim.cancel(); anim = null; }
    const pts = route(from, n);
    if (reduced || pts.length < 2 || (pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y)) {
      place(POS[n]);
      if (!reduced && from !== n) { note.classList.remove('pulse'); void note.offsetWidth; note.classList.add('pulse'); }
      return;
    }
    anim = note.animate(pts.map((p) => ({ left: p.x + '%', top: p.y + '%' })), {
      duration: 420 * (pts.length - 1) + 200, easing: 'cubic-bezier(.55, 0, .35, 1)', fill: 'forwards',
    });
    anim.onfinish = () => { place(POS[n]); if (anim) anim.cancel(); anim = null; };
  }

  function visible(el) { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }
  function startAuto() {
    stopAuto();
    if (reduced || touched || !v2) return;
    timer = setInterval(() => { if (!v2.hidden && visible(stage)) go((step + 1) % 4); }, 4500);
  }
  function stopAuto() { clearInterval(timer); timer = 0; }

  if (v2) {
    const list = v2.querySelector('.hw2-steps');
    list.addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t) go(+t.dataset.step, true); });
    list.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let n = -1;
      if (e.key === 'ArrowRight') n = (i + 1) % 4;
      if (e.key === 'ArrowLeft') n = (i + 3) % 4;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = 3;
      if (n >= 0) { e.preventDefault(); go(n, true); tabs[n].focus(); }
    });
    place(POS[0]);
    zBtc.classList.add('on');
  }

  /* ---------- show / hide ---------- */
  document.addEventListener('tacit:show', (e) => {
    if (e.detail.section !== 'how') return;
    const v = e.detail.v;
    if (v1) v1.classList.toggle('run', v === 1 && !reduced);
    if (v === 2) startAuto(); else stopAuto();
  });
})();
