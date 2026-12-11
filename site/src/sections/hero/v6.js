/* Hero, direction 6: the ring rising under the panel's edge, in characters. Rings travel outward from it like a
   horizon, a few notes (orange: yours) ride them, and a press in the art sends a ring of its own.
   The strip under the panel lists facts; one item is the Bitcoin height, read from mempool.space, hidden if that fails. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#hero > .v[data-v="6"]');
  if (!D || !root) return;

  fetch('https://mempool.space/api/blocks/tip/height').then((r) => (r.ok ? r.text() : null)).then((h) => {
    const n = parseInt(h, 10);
    if (!(n > 0)) return;
    root.querySelectorAll('[data-live="height"]').forEach((li) => { li.querySelector('b').textContent = n.toLocaleString('en-US'); li.hidden = false; });
    D.marquee(root);
  }).catch(() => {});
  D.marquee(root);

  const host = root.querySelector('.h6-art');
  const presses = [];
  const TAU = Math.PI * 2;
  const art = D.art(host, (x, W, H, t) => {
    const R = Math.min(W * 0.3, H * 1.25, 460), cx = W / 2, cy = H + R * 0.34;
    const far = Math.hypot(Math.max(cx, W - cx), cy) + 40;
    /* rings outward */
    const gap = Math.max(22, R * 0.085), ph = (t * 10) % gap;
    x.lineWidth = Math.max(6, gap * 0.42);
    for (let k = 0; ; k++) {
      const r = R + gap * 0.9 + k * gap + ph;
      if (r > far) break;
      const f = 1 - (r - R) / (far - R);
      const segs = 72;
      for (let s = 0; s < segs; s++) {
        const a0 = Math.PI + (s / segs) * Math.PI, a1 = a0 + Math.PI / segs + 0.002;
        const w = 0.45 + 0.55 * Math.sin(a0 * 7 - t * 0.5 + k * 0.9) ** 2;
        x.strokeStyle = `rgba(235,235,232,${(0.18 + 0.82 * f * f) * w})`;
        x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke();
      }
    }
    /* the disc: rings drawn inward, slowly, the tint inside the seal */
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
    x.fillStyle = 'rgba(235,235,232,.16)'; x.fillRect(0, 0, W, H);
    const g2 = gap * 0.7, ph2 = (t * 6) % g2;
    x.lineWidth = g2 * 0.34;
    for (let r = R - g2 * 0.8 - ph2; r > 4; r -= g2) {
      x.strokeStyle = `rgba(235,235,232,${0.25 + 0.4 * (r / R)})`;
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
    }
    x.restore();
    /* the ring itself */
    x.strokeStyle = '#F4F4F1'; x.lineWidth = Math.max(14, R * 0.07);
    x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();
    /* notes riding the rings */
    x.fillStyle = '#F7931A';
    const notes = [[R, 0.16, 0], [R, 0.16, 2.1], [R + gap * 3.9, -0.09, 1], [R + gap * 7.9, 0.06, 4]];
    for (const [r, v, p] of notes) {
      const a = Math.PI + ((((p + t * v) % Math.PI) + Math.PI) % Math.PI);
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (py > H + 4) continue;
      x.beginPath(); x.arc(px, py, Math.max(7, R * 0.022), 0, TAU); x.fill();
    }
    /* rings sent by a press */
    for (let i = presses.length - 1; i >= 0; i--) {
      const p = presses[i], age = t - p.t;
      if (age > 3.2) { presses.splice(i, 1); continue; }
      x.strokeStyle = `rgba(247,147,26,${0.9 * (1 - age / 3.2)})`; x.lineWidth = 5;
      x.beginPath(); x.arc(p.x, p.y, 10 + age * 260, 0, TAU); x.stroke();
    }
  }, { size: 12, k: 2 });
  if (!art) return;
  host.addEventListener('pointerdown', (e) => {
    if (art.reduce) return;
    const r = host.getBoundingClientRect();
    presses.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: art.state.t || 0 });
  });
})();
