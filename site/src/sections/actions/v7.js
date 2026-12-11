/* Product v7: the slider (tabs, swipe, arrow keys, an advance every 7 s until the visitor takes over) and each
   action's drawing: the app's menu glyph traced large in characters, then a slow light passing over it. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const track = root.querySelector('.z7a-track');
  const slides = [...root.querySelectorAll('.z7a-slide')];
  const tabs = [...root.querySelectorAll('.z7a-tabs a')];
  let at = 0, auto = !Z7.reduce, timer = 0;
  const arts = [];

  function go(i, user) {
    at = (i + slides.length) % slides.length;
    track.style.transform = `translateX(calc(${-at} * (100% + 16px)))`;
    slides.forEach((s, k) => { s.classList.toggle('on', k === at); s.inert = k !== at; });
    tabs.forEach((a, k) => { k === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === at)); });
    const a = arts[at]; if (a) { a.t = 0; a.draw(); }
    if (user) { auto = false; clearTimeout(timer); }
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); go(k, true); }));
  root.querySelector('.z7a-tabs').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1), true); tabs[at].focus(); }
  });
  let x0 = null;
  track.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  track.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1), true); });
  root.addEventListener('pointerenter', () => { auto = false; clearTimeout(timer); });

  let visible = false;
  const tick = () => { clearTimeout(timer); if (auto && visible) timer = setTimeout(() => { if (auto && visible && root.offsetParent) { go(at + 1); tick(); } }, 7000); };
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; tick(); }, { threshold: 0.4 }).observe(track);

  /* the glyph shapes, read from the app's own menu drawings */
  function shapes(key) {
    const t = document.createElement('template');
    t.innerHTML = window.Tacit?.svg ? Tacit.svg(key) : '';
    return [...t.content.querySelectorAll('path,circle,ellipse,rect')].map((n) => {
      const a = (k) => +n.getAttribute(k);
      if (n.tagName === 'path') return new Path2D(n.getAttribute('d'));
      const p = new Path2D();
      if (n.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      else if (n.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      else p.rect(a('x'), a('y'), a('width'), a('height'));
      return p;
    });
  }

  slides.forEach((slide) => {
    const host = slide.querySelector('.z7a-media');
    const ps = shapes(slide.dataset.g);
    arts.push(Z7.art(host, {
      section: 'actions', fps: 24, res: 0.5,
      size: (W) => (W > 700 ? 11 : 10),
      draw(S, t) {
        const x = S.sx, w = S.src.width, h = S.src.height;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, w, h);
        /* a faint envelope tint behind the drawing */
        x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = Math.max(1, w / 260);
        const step = w / 26;
        x.beginPath();
        for (let k = -h; k < w + h; k += step) { x.moveTo(k, 0); x.lineTo(k + h * .6, h); }
        x.stroke();
        const s = Math.min(w, h) / 24 * 0.86;
        x.setTransform(s, 0, 0, s, (w - 24 * s) / 2, (h - 24 * s) / 2);
        x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.3;
        ps.forEach((p, i) => {
          const draw = Z7.reduce ? 1 : Math.min(1, Math.max(0, (t - i * 0.35) / 1.6));
          x.setLineDash(draw >= 1 ? [] : [draw * 90, 200]);
          x.strokeStyle = i === ps.length - 1 ? '#F7931A' : '#fff';
          x.stroke(p);
        });
        x.setLineDash([]);
        /* the passing light: dims the drawing outside a slow band */
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'destination-out';
        const b = ((t * 0.12) % 1.6) - 0.3;
        const g = x.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, 'rgba(0,0,0,.45)');
        g.addColorStop(Math.max(0, Math.min(1, b - .15)), 'rgba(0,0,0,.45)');
        g.addColorStop(Math.max(0, Math.min(1, b)), 'rgba(0,0,0,0)');
        g.addColorStop(Math.max(0, Math.min(1, b + .15)), 'rgba(0,0,0,.45)');
        g.addColorStop(1, 'rgba(0,0,0,.45)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'source-over';
        return true;
      },
    }));
  });
  go(0);
})();
