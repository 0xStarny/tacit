/* How it works, direction 6: two rings, Bitcoin and Ethereum, drawn in characters with their marks inside. One orange
   note runs a figure of eight through both; each step of the list is a quarter of its way, and picking one sends the
   note there. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#how > .v[data-v="6"]');
  if (!D || !root) return;
  const TAU = Math.PI * 2;
  let u = 0.25, goal = 0.25;          /* where the note is on its loop, 0..1, and where it heads */
  const trail = [];
  /* the loop: a lemniscate; u = 0 and 0.5 at the middle crossing, 0.25 at the far left (Bitcoin), 0.75 far right (Ethereum) */
  const at = (u, cx, cy, a) => { const s = u * TAU + Math.PI / 2, d = 1 + Math.sin(s) ** 2; return [cx + (a * Math.cos(s)) / d, cy + (a * Math.sin(s) * Math.cos(s)) / d]; };
  const art = D.art(root.querySelector('.w6-art'), (x, W, H, t) => {
    const a = Math.min(W * 0.48, H * 1.05), cx = W / 2, cy = H / 2, r = a * 0.38;
    const L = [cx - a * 0.54, cy], R = [cx + a * 0.54, cy];
    /* chains */
    x.lineWidth = Math.max(8, r * 0.09); x.strokeStyle = '#EDEDEA';
    for (const [px, py] of [L, R]) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.stroke(); }
    const b = D.icon('btc', () => art && art.redraw()), e = D.icon('eth', () => art && art.redraw());
    const m = r * 1.15;
    if (b) x.drawImage(b, L[0] - m / 2, L[1] - m / 2, m, m);
    if (e) x.drawImage(e, R[0] - m / 2, R[1] - m / 2, m, m);
    /* the way */
    x.strokeStyle = 'rgba(235,235,232,.34)'; x.lineWidth = 3;
    x.beginPath();
    for (let i = 0; i <= 200; i++) { const p = at(i / 200, cx, cy, a); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }
    x.stroke();
    /* the note: eases toward its goal, then drifts on slowly */
    let d = (goal - u + 1) % 1; if (d > 0.98) d = 0;      /* always forward along the loop */
    u = (u + (art && art.reduce ? d : d * 0.06 + 0.0006)) % 1;
    if (d < 0.01) goal = u;
    trail.unshift(at(u, cx, cy, a)); if (trail.length > 14) trail.pop();
    trail.forEach((p, i) => { x.fillStyle = `rgba(247,147,26,${1 - i / 14})`; x.beginPath(); x.arc(p[0], p[1], Math.max(4, r * 0.11) * (1 - i / 22), 0, TAU); x.fill(); });
  }, { size: 12, k: 2 });
  /* steps map to quarters: on Bitcoin (left lobe), the crossing, on Ethereum (right lobe), the crossing back */
  const Q = [0.25, 0.5, 0.75, 0.0];
  D.tabs(root.querySelector('.w6-steps'), [...root.querySelectorAll('.w6-p')], {
    area: root.querySelector('.w6-panel'), every: 6000,
    onpick: (i) => { goal = Q[i]; if (art) art.redraw(); },
  });
})();
