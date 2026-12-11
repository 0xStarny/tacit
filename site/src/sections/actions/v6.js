/* Product, direction 6: every action shown at once. Each dark tile traces the app's menu glyph in characters once,
   slowly, the first time its row comes into view; afterwards only a very slow, faint light crosses it. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#actions > .v[data-v="6"]');
  if (!D || !root) return;

  function shapes(key) {
    const t = document.createElement('template');
    t.innerHTML = window.Tacit?.svg ? Tacit.svg(key) : '';
    return [...t.content.querySelectorAll('path,circle,ellipse,rect,line,polyline')].map((n) => {
      const a = (k) => +n.getAttribute(k);
      if (n.tagName === 'path') return new Path2D(n.getAttribute('d'));
      const p = new Path2D();
      if (n.tagName === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, Math.PI * 2);
      else if (n.tagName === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, Math.PI * 2);
      else if (n.tagName === 'line') { p.moveTo(a('x1'), a('y1')); p.lineTo(a('x2'), a('y2')); }
      else if (n.tagName === 'polyline') { const q = n.getAttribute('points').trim().split(/[\s,]+/).map(Number); for (let i = 0; i < q.length; i += 2) i ? p.lineTo(q[i], q[i + 1]) : p.moveTo(q[i], q[i + 1]); }
      else p.rect(a('x'), a('y'), a('width'), a('height'));
      return p;
    });
  }

  root.querySelectorAll('.a6-row').forEach((row) => {
    const host = row.querySelector('.a6-tile');
    const ps = shapes(row.dataset.g);
    let seen = D.reduce ? 1 : 0, t0 = D.reduce ? -1e9 : 0;
    const art = D.art(host, (x, W, H, t) => {
      const s = H / 24 * 0.62;
      x.save();
      x.translate((W - 24 * s) / 2, (H - 24 * s) / 2); x.scale(s, s);
      x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.2; x.strokeStyle = '#fff';
      const since = t - t0;
      ps.forEach((p, i) => {
        const d = seen ? Math.min(1, Math.max(0, (since - i * 0.9) / 4.5)) : 0;
        if (d <= 0) return;
        x.setLineDash(d >= 1 ? [] : [d * 90, 200]);
        x.stroke(p);
      });
      x.restore();
      /* a slow, faint light across the tile: dims everything outside a band */
      x.globalCompositeOperation = 'destination-out';
      const b = ((t * 0.03) % 1.6) - 0.3, c = (v) => Math.max(0, Math.min(1, v));
      const g = x.createLinearGradient(0, 0, W, H * 0.4);
      g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(c(b - .16), 'rgba(0,0,0,.38)');
      g.addColorStop(c(b), 'rgba(0,0,0,0)');
      g.addColorStop(c(b + .16), 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,.38)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-over';
    }, { size: 9, k: 2 });
    if (art && !D.reduce) {
      new IntersectionObserver((es, io) => {
        if (es[0].isIntersecting && !seen && host.offsetParent !== null) { seen = 1; t0 = art.state.t || 0; io.disconnect(); art.redraw(); }
      }, { threshold: 0.5 }).observe(host);
    }
  });
})();
