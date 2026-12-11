/* How it works, direction 6: two rings, Bitcoin and Ethereum, drawn in quiet grey characters with their marks inside.
   One orange note, the only orange, runs a figure of eight through both; picking a step sends it there slowly. No
   autoplay: the visitor steps. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#how > .v[data-v="6"]');
  if (!D || !root) return;
  const TAU = Math.PI * 2;
  let u = 0.25, goal = 0.25;          /* where the note is on its loop, 0..1, and where it heads */
  const trail = [];
  /* the loop: a lemniscate; u = 0 and 0.5 at the middle crossing, 0.25 at the far left (Bitcoin), 0.75 far right (Ethereum) */
  const at = (u, cx, cy, a) => { const s = u * TAU + Math.PI / 2, d = 1 + Math.sin(s) ** 2; return [cx + (a * Math.cos(s)) / d, cy + (a * Math.sin(s) * Math.cos(s)) / d]; };
  const art = D.art(root.querySelector('.w6-art'), (x, W, H) => {
    const a = Math.min(W * 0.48, H * 1.05), cx = W / 2, cy = H / 2, r = a * 0.38;
    const L = [cx - a * 0.54, cy], R = [cx + a * 0.54, cy];
    /* chains, thin and dim */
    x.lineWidth = Math.max(5, r * 0.05); x.strokeStyle = 'rgba(237,237,234,.75)';
    for (const [px, py] of [L, R]) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.stroke(); }
    const b = D.icon('btc', () => art && art.redraw()), e = D.icon('eth', () => art && art.redraw());
    const m = r * 0.9;
    x.save(); x.filter = 'grayscale(1)'; x.globalAlpha = 0.6;
    if (b) x.drawImage(b, L[0] - m / 2, L[1] - m / 2, m, m);
    if (e) x.drawImage(e, R[0] - m / 2, R[1] - m / 2, m, m);
    x.restore();
    /* the way */
    x.strokeStyle = 'rgba(235,235,232,.22)'; x.lineWidth = 2;
    x.beginPath();
    for (let i = 0; i <= 200; i++) { const p = at(i / 200, cx, cy, a); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }
    x.stroke();
    /* the note: eases toward its goal at half the old pace, then rests there */
    let d = (goal - u + 1) % 1; if (d > 0.98) d = 0;      /* always forward along the loop */
    u = (u + (art && art.reduce ? d : d * 0.03)) % 1;
    if (d < 0.002) u = goal;
    trail.unshift(at(u, cx, cy, a)); if (trail.length > 8) trail.pop();
    trail.forEach((p, i) => { x.fillStyle = `rgba(247,147,26,${1 - i / 8})`; x.beginPath(); x.arc(p[0], p[1], Math.max(4, r * 0.09) * (1 - i / 16), 0, TAU); x.fill(); });
  }, { size: 12, k: 2 });
  /* steps map to quarters: on Bitcoin (left lobe), the crossing, on Ethereum (right lobe), the crossing back */
  const Q = [0.25, 0.5, 0.75, 0.0];
  D.tabs(root.querySelector('.w6-steps'), [...root.querySelectorAll('.w6-p')], {
    area: root.querySelector('.w6-panel'),
    onpick: (i) => { goal = Q[i]; if (art) art.redraw(); },
  });
})();
