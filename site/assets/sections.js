/* ---- hero (earlier) ---- */
(() => {
  const sec = document.getElementById('hero');
  if (!sec) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- v1: the note ---------- */
  const v1 = sec.querySelector('[data-v="1"] .hn');
  if (v1) {
    const micro = v1.querySelector('.hn-micro');
    if (micro) micro.textContent = 'tacit '.repeat(220);
    const seal = v1.querySelector('.hn-seal');
    const open = (o) => v1.classList.toggle('open', o);
    if (seal) {
      seal.addEventListener('pointerenter', () => open(true));
      seal.addEventListener('pointerleave', () => open(false));
      seal.addEventListener('focus', () => open(true));
      seal.addEventListener('blur', () => open(false));
      seal.addEventListener('click', () => open(!v1.classList.contains('open')));
    }
  }

  /* ---------- v2: two chains on a canvas ---------- */
  const cv = sec.querySelector('[data-v="2"] .hc-cv');
  const chains = cv ? makeChains(cv) : null;

  function makeChains(view) {
    // the scene is painted off screen, then printed on the visible canvas as ASCII characters
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const C = {
      block: '#1B2130', edge: '#2E3546', fresh: '#7A88AA', rail: '#2A303C', seam: '#30374A',
      ink: '#ECEEF3', sig: '#F7931A', path: '#3A4254', tx: '#6B7898', rest: '#8A93A6',
    };
    const css = (n, fb) => getComputedStyle(view).getPropertyValue(n).trim() || fb;
    function present() {
      if (window.TacitAscii) {
        TacitAscii.post(canvas, view, { W, H, dpr, size: W < 640 ? 10 : 12, base: css('--n-ink-2', '#A2A9B8'), ink: css('--n-ink', '#ECEEF3'), sig: css('--signal', '#F7931A') });
      } else {
        const v = view.getContext('2d'); v.setTransform(1, 0, 0, 1, 0, 0); v.clearRect(0, 0, view.width, view.height); v.drawImage(canvas, 0, 0);
      }
    }
    let W = 0, H = 0, dpr = 1, cx = 0, railY = 0, bx0 = 0, ex0 = 0;
    let B, E;
    let t = 0, last = 0, raf = 0, wanted = false, onScreen = true, ready = false;
    let btc = [], eth = [], notes = [], pulses = [];
    let nextB = 0, nextE = 0;

    function sizes() {
      const small = W < 640;
      B = { size: small ? 20 : 30, gap: small ? 11 : 16, T: 4.2, r: 4 };
      E = { size: small ? 11 : 16, gap: small ? 6 : 9, T: 1.05, r: 3 };
      cx = W / 2; railY = H * 0.5;
      bx0 = cx - (small ? 40 : 72);
      ex0 = cx + (small ? 36 : 64);
    }
    const stepB = () => B.size + B.gap;
    const stepE = () => E.size + E.gap;
    const leftB = (b) => bx0 - B.size - ((t - b.born) / B.T) * stepB();
    const leftE = (b) => ex0 + ((t - b.born) / E.T) * stepE();
    const centerOf = (side, b) => side === 'btc'
      ? { x: leftB(b) + B.size / 2, y: railY }
      : { x: leftE(b) + E.size / 2, y: railY };

    function spawnB(born, prefill) {
      const b = { born, id: Math.random() };
      btc.push(b);
      if (Math.random() < 0.55) {
        notes.push({ state: 'ride', side: 'btc', blk: b, launchAt: prefill ? born + 2 + Math.random() * 3 : born + 2.4 + Math.random() * 2.2 });
      }
    }
    function spawnE(born) {
      const b = { born, id: Math.random() };
      eth.push(b);
      if (Math.random() < 0.06) notes.push({ state: 'ride', side: 'eth', blk: b, launchAt: born + 1.4 + Math.random() * 1.5 });
    }
    function prefill() {
      btc = []; eth = []; notes = []; pulses = [];
      const nb = Math.ceil(bx0 / stepB()) + 2;
      for (let k = nb; k >= 0; k--) spawnB(t - k * B.T, true);
      const ne = Math.ceil((W - ex0) / stepE()) + 2;
      for (let k = ne; k >= 0; k--) spawnE(t - k * E.T);
      // older Bitcoin notes have already crossed: leave them resting
      notes.forEach((n) => { if (n.launchAt < t) { n.state = 'rest'; n.launchAt = Infinity; } });
      nextB = t + B.T; nextE = t + E.T;
      ready = true;
    }

    function launch(n) {
      const from = centerOf(n.side, n.blk);
      const toSide = n.side === 'btc' ? 'eth' : 'btc';
      const list = toSide === 'eth' ? eth : btc;
      const target = list[list.length - 1];
      if (!target) return;
      n.state = 'fly'; n.from = from; n.toSide = toSide; n.target = target; n.t0 = t;
      n.dur = 1.9 + Math.random() * 0.4;
      n.cy = toSide === 'eth' ? railY - H * 0.38 : railY + H * 0.38;
      n.px = from.x;
    }

    const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
    function bez(n, u) {
      const to = centerOf(n.toSide, n.target);
      const ctrl = { x: (n.from.x + to.x) / 2, y: n.cy };
      const a = 1 - u;
      return { x: a * a * n.from.x + 2 * a * u * ctrl.x + u * u * to.x, y: a * a * n.from.y + 2 * a * u * ctrl.y + u * u * to.y };
    }

    function update() {
      while (t >= nextB) { spawnB(nextB, false); nextB += B.T; }
      while (t >= nextE) { spawnE(nextE); nextE += E.T; }
      btc = btc.filter((b) => leftB(b) + B.size > -40);
      eth = eth.filter((b) => leftE(b) < W + 40);
      const alive = new Set([...btc, ...eth]);
      notes = notes.filter((n) => n.state === 'fly' ? alive.has(n.target) || (t - n.t0) < n.dur : alive.has(n.blk));
      for (const n of notes) {
        if (n.state === 'ride' && t >= n.launchAt) launch(n);
        if (n.state === 'fly') {
          const u = Math.min(1, (t - n.t0) / n.dur);
          const p = bez(n, ease(u));
          if ((n.px - cx) * (p.x - cx) <= 0 && n.px !== p.x) pulses.push({ y: p.y, t0: t });
          n.px = p.x;
          if (u >= 1) { n.state = 'rest'; n.side = n.toSide; n.blk = n.target; n.launchAt = Infinity; }
        }
      }
      pulses = pulses.filter((p) => t - p.t0 < 1.1);
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    function note(x, y, r, muted) {
      const o = r * 0.22, g = r * 0.09;
      ctx.fillStyle = muted ? C.rest : C.ink;
      ctx.beginPath(); ctx.arc(x - o, y - g, r, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = muted ? C.path : C.sig;
      ctx.beginPath(); ctx.arc(x + o, y + g, r, 0, Math.PI); ctx.closePath(); ctx.fill();
    }
    function block(left, size, r, born, T, isBtc) {
      const age = t - born;
      const k = Math.min(1, age / 0.45);
      const s = size * (0.7 + 0.3 * k);
      const x = left + (size - s) / 2, y = railY - s / 2;
      ctx.globalAlpha = 0.35 + 0.65 * k;
      roundRect(x, y, s, s, r);
      ctx.fillStyle = C.block; ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = age < T ? C.fresh : C.edge; ctx.stroke();
      if (isBtc && s > 18) {
        ctx.strokeStyle = C.tx; ctx.globalAlpha *= 0.55;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) { const yy = y + s * (0.32 + i * 0.18); ctx.moveTo(x + s * 0.24, yy); ctx.lineTo(x + s * (i === 2 ? 0.52 : 0.76), yy); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function draw() { paint(); present(); }
    function paint() {
      ctx.clearRect(0, 0, W, H);
      // rails
      ctx.strokeStyle = C.rail; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, railY + 0.5); ctx.lineTo(bx0, railY + 0.5); ctx.moveTo(ex0, railY + 0.5); ctx.lineTo(W, railY + 0.5); ctx.stroke();
      // seam
      const top = railY - H * 0.42, bot = railY + H * 0.42;
      ctx.strokeStyle = C.seam;
      ctx.beginPath(); ctx.moveTo(cx + 0.5, top); ctx.lineTo(cx + 0.5, bot); ctx.stroke();
      for (const p of pulses) {
        const a = 1 - (t - p.t0) / 1.1;
        const len = 18 + (1 - a) * 70;
        ctx.globalAlpha = Math.max(0, a);
        ctx.strokeStyle = C.sig; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(cx + 0.5, Math.max(top, p.y - len)); ctx.lineTo(cx + 0.5, Math.min(bot, p.y + len)); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = 1;
      }
      // blocks
      for (const b of btc) block(leftB(b), B.size, B.r, b.born, B.T, true);
      for (const b of eth) block(leftE(b), E.size, E.r, b.born, E.T, false);
      // notes
      for (const n of notes) {
        if (n.state === 'fly') {
          const u = Math.min(1, (t - n.t0) / n.dur);
          const eu = ease(u);
          // the proof path, faint, then a short trail
          ctx.strokeStyle = C.path; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
          ctx.beginPath();
          for (let i = 0; i <= 28; i++) { const q = bez(n, i / 28); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = C.sig; ctx.lineWidth = 1.5;
          ctx.beginPath();
          const from = Math.max(0, eu - 0.16);
          for (let i = 0; i <= 10; i++) { const q = bez(n, from + (eu - from) * (i / 10)); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
          ctx.stroke(); ctx.lineWidth = 1;
          const p = bez(n, eu);
          note(p.x, p.y, W < 640 ? 5 : 6.5, false);
        } else {
          const c = centerOf(n.side, n.blk);
          const big = n.side === 'btc' ? B.size : E.size;
          note(c.x, c.y, Math.max(3, big * (n.side === 'btc' ? 0.24 : 0.3)), n.state === 'rest');
        }
      }
    }

    function resize() {
      const r = view.getBoundingClientRect();
      if (!r.width) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      view.width = canvas.width; view.height = canvas.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizes();
      return true;
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now; t += dt;
      update(); draw();
      raf = requestAnimationFrame(frame);
    }
    function run() {
      if (raf || !wanted || !onScreen) return;
      if (!resize()) return;
      if (!ready) prefill();
      if (reduce) {
        // one still frame with a note halfway across
        const n = notes.find((x) => x.state === 'ride' && x.side === 'btc') || null;
        if (n) { launch(n); n.t0 = t - n.dur * 0.5; }
        update(); draw();
        return;
      }
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function halt() { cancelAnimationFrame(raf); raf = 0; }

    new ResizeObserver(() => { if (!wanted) return; const was = raf; halt(); if (resize()) { if (!ready) prefill(); draw(); } if (was || reduce) run(); }).observe(view);
    new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; onScreen ? run() : halt(); }).observe(view);
    document.addEventListener('tacit:theme', () => { if (W) present(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else run(); });

    return {
      start() { wanted = true; requestAnimationFrame(run); },
      stop() { wanted = false; halt(); },
    };
  }

  /* ---------- v3: the card ---------- */
  const card = sec.querySelector('[data-v="3"] .hk-card');
  if (card) {
    const tabs = [...card.querySelectorAll('[role="tab"]')];
    const panels = [...card.querySelectorAll('.hk-panel')];
    const go = card.querySelector('.hk-go');
    const out = (k) => card.querySelector(`[data-s="${k}"]`);
    const FEE = 'Relayer fee paid inside the proof';
    const M = {
      shield: { asset: 'ETH into tETH', tk: 'ETH', dest: 'Your tacit1 ID, in the private pool', fee: FEE },
      swap: { asset: 'ETH for TAC, inside the pool', tk: 'ETH', dest: 'Your tacit1 ID', fee: FEE },
      send: { asset: 'TAC, sent privately', tk: 'TAC', dest: null, fee: FEE },
      earn: { asset: 'tETH into a farm, rewards in wTAC', tk: 'tETH', dest: 'A farm in the private pool', fee: FEE },
    };
    let mode = 'shield';

    const clean = (v) => {
      v = v.replace(/,/g, '.').replace(/[^\d.]/g, '');
      const i = v.indexOf('.');
      if (i !== -1) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '');
      return v.slice(0, 18);
    };
    function paint() {
      const m = M[mode];
      const panel = panels.find((p) => p.dataset.m === mode);
      const amt = panel.querySelector('[data-amt]')?.value || '';
      const to = panel.querySelector('[data-to]')?.value.trim() || '';
      out('asset').textContent = m.asset;
      const a = out('amount');
      a.textContent = amt && +amt > 0 ? `${amt} ${m.tk}` : 'Enter an amount';
      a.classList.toggle('empty', !(amt && +amt > 0));
      const d = out('dest');
      const dest = m.dest || to || 'Enter a recipient';
      d.textContent = dest;
      d.classList.toggle('empty', !m.dest && !to);
      d.classList.toggle('mono', !m.dest && !!to);
      out('fee').textContent = m.fee;
      const mir = panel.querySelector('[data-mirror]');
      if (mir) mir.textContent = amt && +amt > 0 ? amt : '0';
      go.setAttribute('href', `app/#/${mode}`);
    }
    function select(tab, focus) {
      mode = tab.dataset.m;
      tabs.forEach((b) => { const on = b === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      panels.forEach((p) => { p.hidden = p.dataset.m !== mode; });
      if (focus) tab.focus();
      paint();
    }
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => select(b));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    card.addEventListener('input', (e) => {
      const el = e.target;
      if (el.matches('[data-amt]')) { const c = clean(el.value); if (c !== el.value) el.value = c; }
      paint();
    });
    paint();
  }

  /* ---------- lifecycle ---------- */
  document.addEventListener('tacit:show', (e) => {
    if (!e.detail || e.detail.section !== 'hero' || !chains) return;
    if (e.detail.v === 2) chains.start(); else chains.stop();
  });
})();

/* ---- actions (earlier) ---- */
(() => {
  const sec = document.getElementById('actions');
  if (!sec) return;

  /* v1: keyboard-accessible tabs */
  const list = sec.querySelector('.ap-tabs');
  if (list) {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        let j = -1;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = tabs.length - 1;
        if (j > -1) { e.preventDefault(); select(tabs[j], true); }
      });
    });
  }
})();

/* ---- privacy (earlier) ---- */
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

/* ---- assets (earlier) ---- */
(() => {
  const root = document.getElementById('assets');
  if (!root) return;

  // v1: accessible tabs (click, arrows, Home, End)
  const list = root.querySelector('.as1-tabs');
  if (list) {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
    };
    list.addEventListener('click', (e) => {
      const t = e.target.closest('[role="tab"]');
      if (t) select(t);
    });
    list.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let n = -1;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = tabs.length - 1;
      if (n >= 0) { e.preventDefault(); select(tabs[n], true); }
    });
  }
})();

/* ---- how (earlier) ---- */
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

/* ---- verify (earlier) ---- */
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

/* ---- build (earlier) ---- */
(() => {
  // Papers: bring the row back to its first sheet whenever the variant is shown again.
  document.addEventListener('tacit:show', (e) => {
    if (e.detail.section !== 'build' || e.detail.v !== 3) return;
    const row = e.detail.el.querySelector('.bp-row');
    if (row) row.scrollLeft = 0;
  });
})();

/* ---- footer (earlier) ---- */
/* Footer: the watermark is drawn by assets/ascii.js (data-ascii="mark"). */
