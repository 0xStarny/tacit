/* Product v7: all six actions shown at once. Each tile traces the app's menu glyph in characters once, slowly, the
   first time its row comes into view; afterwards only a very slow, faint light passes over it. */
(() => {
  const root = document.querySelector('#actions > .v[data-v="7"]');
  if (!root || !window.Z7) return;

  /* the glyph shapes, read from the app's own menu drawings */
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

  root.querySelectorAll('.z7a-row').forEach((row) => {
    const host = row.querySelector('.z7a-media');
    const ps = shapes(row.dataset.g);
    let seen = Z7.reduce ? 1 : 0, t0 = Z7.reduce ? -1e9 : 0;
    const art = Z7.art(host, {
      section: 'actions', fps: 10, res: 0.5,
      size: (W) => (W > 180 ? 8 : 7),
      draw(S, t) {
        const x = S.sx, w = S.src.width, h = S.src.height;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, w, h);
        /* a very faint envelope tint behind the drawing */
        x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = Math.max(1, Math.min(w, h) / 260);
        const step = Math.min(w, h) / 14;
        x.beginPath();
        for (let k = -h; k < w + h; k += step) { x.moveTo(k, 0); x.lineTo(k + h * .6, h); }
        x.stroke();
        const s = Math.min(w, h) / 24 * 0.8;
        x.setTransform(s, 0, 0, s, (w - 24 * s) / 2, (h - 24 * s) / 2);
        x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2; x.strokeStyle = '#fff';
        const since = t - t0;
        ps.forEach((p, i) => {
          const d = seen ? Math.min(1, Math.max(0, (since - i * 0.9) / 4.5)) : 0;
          if (d <= 0) return;
          x.setLineDash(d >= 1 ? [] : [d * 90, 200]);
          x.stroke(p);
        });
        x.setLineDash([]);
        /* the passing light: dims the drawing outside a slow band */
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'destination-out';
        const b = ((t * 0.03) % 1.6) - 0.3;
        const g = x.createLinearGradient(0, 0, w, h);
        const c = (v) => Math.max(0, Math.min(1, v));
        g.addColorStop(0, 'rgba(0,0,0,.4)');
        g.addColorStop(c(b - .18), 'rgba(0,0,0,.4)');
        g.addColorStop(c(b), 'rgba(0,0,0,0)');
        g.addColorStop(c(b + .18), 'rgba(0,0,0,.4)');
        g.addColorStop(1, 'rgba(0,0,0,.4)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'source-over';
        return true;
      },
    });
    if (!Z7.reduce) {
      new IntersectionObserver((es, io) => {
        if (es[0].isIntersecting && !seen && host.offsetParent !== null) { seen = 1; t0 = art.t; io.disconnect(); art.draw(); }
      }, { threshold: 0.5 }).observe(host);
    }
  });
})();
