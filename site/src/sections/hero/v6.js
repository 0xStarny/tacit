/* Hero, direction 6: Tacit's mark rising under the panel's edge, in characters, like a sun on the horizon. The ring
   carries a band of security tint and a lit arc that keeps going round (the books being checked); the orange t rises
   inside it. Rings travel outward like a horizon, a few notes (orange: yours) ride them, and a press in the art sends
   a ring of its own. The strip at the panel's foot lists facts; one item is the Bitcoin height, read from
   mempool.space, hidden if that fails. */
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
  const TAU = Math.PI * 2, PI = Math.PI;
  const ease = (u) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
  let rise0 = null;

  const art = D.art(host, (x, W, H, t) => {
    /* the mark rises once when first shown, then stays */
    if (rise0 === null) rise0 = t;
    const rise = D.reduce ? 1 : ease((t - rise0) / 2.6);
    const R = Math.max(90, Math.min(W * 0.29, (H * 0.9) / 0.78));
    const cx = W / 2, cy = H + R * 0.22 + (1 - rise) * R * 0.9;
    const far = Math.hypot(Math.max(cx, W - cx), cy) + 40;
    const gap = Math.max(22, R * 0.09), ph = (t * 10) % gap;
    x.lineCap = 'butt';

    /* the horizon: rings travelling outward, brighter where a slow wave passes */
    x.lineWidth = Math.max(6, gap * 0.4);
    for (let k = 0; ; k++) {
      const r = R + gap * 2.2 + k * gap + ph;
      if (r > far) break;
      const f = 1 - (r - R) / (far - R);
      const segs = 90;
      for (let s = 0; s < segs; s++) {
        const a0 = PI + (s / segs) * PI, a1 = a0 + PI / segs + 0.002;
        const w = 0.35 + 0.65 * Math.sin(a0 * 6 - t * 0.45 + k * 0.8) ** 2;
        x.strokeStyle = `rgba(235,235,232,${(0.1 + 0.9 * f * f) * w})`;
        x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke();
      }
    }

    /* a guilloche band hugging the ring: two crossing waves, as on a banknote's border */
    x.lineWidth = Math.max(5, R * 0.02);
    for (const [n, sgn, al] of [[22, 1, 0.95], [22, -1, 0.7], [15, 1, 0.45]]) {
      x.strokeStyle = `rgba(235,235,232,${al})`;
      x.beginPath();
      for (let i = 0; i <= 360; i++) {
        const a = PI + (i / 360) * PI;
        const r = R + gap * (1.1 + 0.55 * Math.sin(n * a + sgn * t * 0.35));
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
    }

    /* the disc: sealed tint inside, drawn as slow inward rings */
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
    x.fillStyle = 'rgba(235,235,232,.1)'; x.fillRect(0, 0, W, H);
    const g2 = gap * 0.62, ph2 = (t * 5) % g2;
    x.lineWidth = g2 * 0.3;
    for (let r = R - g2 * 0.9 - ph2; r > 4; r -= g2) {
      x.strokeStyle = `rgba(235,235,232,${0.22 + 0.4 * (r / R)})`;
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
    }
    x.restore();

    /* the ring itself, and the lit arc going round it */
    const ringW = Math.max(16, R * 0.085);
    x.strokeStyle = 'rgba(244,244,241,.82)'; x.lineWidth = ringW;
    x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();
    const sweep = PI + ((t * 0.32) % 1) * PI;
    for (let i = 0; i < 14; i++) {
      const a1 = sweep - i * 0.035, a0 = a1 - 0.036;
      x.strokeStyle = `rgba(255,255,255,${1 - i / 14})`; x.lineWidth = ringW * 1.12;
      x.beginPath(); x.arc(cx, cy, R, a0, a1); x.stroke();
    }

    /* the t, in orange, on the logo's own 32 grid (ring r = 13 at 16,16) */
    const s = R / 13, ox = cx - 16 * s, oy = cy - 16 * s;
    x.strokeStyle = '#F7931A'; x.lineCap = 'round'; x.lineJoin = 'round';
    x.lineWidth = 2.8 * s;
    x.beginPath(); x.moveTo(ox + 17.5 * s, oy + 7 * s); x.lineTo(ox + 13 * s, oy + 22.5 * s);
    x.quadraticCurveTo(ox + 13 * s, oy + 25 * s, ox + 18 * s, oy + 24 * s); x.stroke();
    x.lineWidth = 2.4 * s;
    x.beginPath(); x.moveTo(ox + 10 * s, oy + 11 * s); x.lineTo(ox + 21 * s, oy + 11 * s); x.stroke();
    x.lineCap = 'butt';

    /* notes riding the rings */
    x.fillStyle = '#F7931A';
    const notes = [[R + gap * 1.1, 0.14, 0.4], [R + gap * 1.1, 0.14, 2.3], [R + gap * 4.2, -0.08, 1], [R + gap * 7.2, 0.06, 2.8], [R + gap * 10.2, -0.045, 0.2]];
    for (const [r, v, p] of notes) {
      const a = PI + ((((p + t * v) % PI) + PI) % PI);
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (py > H + 4) continue;
      x.beginPath(); x.arc(px, py, Math.max(7, R * 0.024), 0, TAU); x.fill();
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
