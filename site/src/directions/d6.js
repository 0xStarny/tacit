/* Direction 6: shared helpers. Art zones are drawn on a small offscreen canvas and redrawn as characters with
   TacitAscii.post(), like the app's menu art. A zone runs only while its variant is shown and on screen, at 24 frames
   a second, and draws one still frame under prefers-reduced-motion. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prop = (el, n, fb) => (getComputedStyle(el).getPropertyValue(n).trim() || fb);

  function art(host, draw, o = {}) {
    const A = window.TacitAscii;
    if (!A || !host) return null;
    const size = o.size || 12, k = o.k || 2;
    const view = document.createElement('canvas');
    view.className = 'd6-cv'; view.setAttribute('aria-hidden', 'true');
    host.prepend(view);
    const src = document.createElement('canvas'), sx = src.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, on = false, t = o.t0 || 0, last = 0, acc = 0, col = null;
    const st = {};
    function colors() { col = { base: prop(host, '--tint', '#7C7D85'), ink: prop(host, '--ink', '#E4E4E1'), sig: prop(host, '--signal', '#F7931A') }; }
    function resize() {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      view.width = Math.round(W * dpr); view.height = Math.round(H * dpr);
      src.width = Math.max(1, Math.round(W / k)); src.height = Math.max(1, Math.round(H / k));
      return true;
    }
    function frame() {
      if (!W) return;
      if (!col) colors();
      sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, src.width, src.height);
      sx.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
      st.t = t;
      draw(sx, W, H, t, st);
      A.post(src, view, { W, H, dpr, size, base: col.base, ink: col.ink, sig: col.sig });
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; acc += dt;
      if (acc < 1 / 24) return;
      t += acc; acc = 0; frame();
    }
    const visible = () => on && host.offsetParent !== null && !document.hidden;
    function start() {
      if (raf || !visible()) return;
      if (!W && !resize()) return;
      frame();
      if (!reduce && !o.still) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    new ResizeObserver(() => { if (host.offsetParent !== null && resize()) frame(); }).observe(host);
    new IntersectionObserver((es) => { on = es[0].isIntersecting; on ? start() : stop(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('tacit:show', () => { stop(); requestAnimationFrame(() => { if (host.offsetParent !== null) { colors(); if (resize()) frame(); start(); } }); });
    document.addEventListener('tacit:theme', () => { colors(); frame(); });
    return { start, stop, redraw: frame, state: st, reduce };
  }

  /* a token's mark as a canvas, its dark disc taken out so only the ring and the letter print */
  const icons = {};
  function icon(id, onready) {
    const e = icons[id] || (icons[id] = { ready: false, c: document.createElement('canvas'), wait: [] });
    if (e.ready) return e.c;
    if (onready) e.wait.push(onready);
    if (!e.img) {
      e.img = new Image();
      e.img.onload = () => {
        const S = 256; e.c.width = e.c.height = S;
        const x = e.c.getContext('2d', { willReadFrequently: true });
        x.drawImage(e.img, 0, 0, S, S);
        const d = x.getImageData(0, 0, S, S), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const l = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255; if (l < 0.16) p[i + 3] = 0; }
        x.putImageData(d, 0, 0);
        e.ready = true; e.wait.forEach((f) => f()); e.wait = [];
      };
      e.img.src = 'assets/tokens/' + id + '.svg';
    }
    return null;
  }

  /* a sideways strip: the items twice, so the loop is seamless; its speed follows its length */
  function marquee(root) {
    root.querySelectorAll('.d6-marq-track').forEach((tr) => {
      if (!tr.dataset.dup) {
        tr.dataset.dup = '1';
        [...tr.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); tr.appendChild(c); });
      }
      requestAnimationFrame(() => { const w = tr.scrollWidth / 2; if (w) tr.style.setProperty('--d6-marq-dur', Math.round(w / 38) + 's'); });
      const box = tr.parentElement;
      new IntersectionObserver((es) => box.classList.toggle('paused', !es[0].isIntersecting)).observe(box);
    });
  }

  /* tabs in the app's manner: arrow keys move, one panel shown; optional auto advance that pauses on hover and focus */
  function tabs(list, panels, o = {}) {
    const btns = [...list.querySelectorAll('[role="tab"]')];
    let i = 0, timer = 0, held = false, live = false;
    function pick(n, user) {
      i = (n + btns.length) % btns.length;
      btns.forEach((b, j) => { const on = j === i; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.remove('run'); });
      panels.forEach((p, j) => { p.hidden = j !== i; });
      if (o.onpick) o.onpick(i, btns[i]);
      if (user) { held = true; stop(); }
      if (live && !held) run();
    }
    function run() {
      stop();
      if (reduce || !o.every) return;
      const b = btns[i];
      void b.offsetWidth; b.classList.add('run');
      b.style.setProperty('--d6-every', o.every + 'ms');
      timer = setTimeout(() => pick(i + 1), o.every);
    }
    function stop() { clearTimeout(timer); timer = 0; btns.forEach((b) => b.classList.remove('run')); }
    btns.forEach((b, j) => {
      b.addEventListener('click', () => pick(j, true));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); pick(i + d, true); btns[i].focus(); }
      });
    });
    const area = o.area || list;
    area.addEventListener('pointerenter', () => { held = true; stop(); });
    area.addEventListener('pointerleave', () => { held = false; if (live) run(); });
    new IntersectionObserver((es) => { live = es[0].isIntersecting && area.offsetParent !== null; live && !held ? run() : stop(); }, { threshold: 0.35 }).observe(area);
    pick(0);
    return { pick, get i() { return i; } };
  }

  window.TacitD6 = { art, icon, marquee, tabs, reduce, prop };
})();
