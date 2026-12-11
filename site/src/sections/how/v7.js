/* How it works v7: one scene in characters. Bitcoin's blocks on the left, the pool's ring on the right, the proof
   paths between them; the orange note goes across by proof and comes back, and the steps below follow it. */
(() => {
  const root = document.querySelector('#how > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const steps = [...root.querySelectorAll('.z7w-steps li')];
  const PH = 4;
  let phase = -1;
  function mark(p) {
    if (p === phase) return;
    phase = p;
    steps.forEach((li, k) => li.classList.toggle('on', k === p));
  }
  root.style.setProperty('--z7w-dur', PH + 's');
  const ease = (x) => x * x * (3 - 2 * x);

  Z7.art(root.querySelector('.z7w-scene'), {
    section: 'how', res: 0.5, fps: 24,
    size: (W) => (W > 900 ? 12 : W > 500 ? 10 : 9),
    draw(S, t) {
      const x = S.sx, w = S.src.width, h = S.src.height, u = Math.min(w / 16, h / 9);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const tt = Z7.reduce ? PH * 2.5 : t;
      const p = Math.floor(tt / PH) % 4, f = (tt % PH) / PH;
      if (!Z7.reduce) mark(p);

      /* Bitcoin: a strip of blocks drifting left, a new one every cycle */
      const bs = u * 1.05, gap = u * 0.42, by = h * 0.5 - bs / 2, cyc = (tt / (PH * 4)) % 1;
      const shift = cyc * (bs + gap);
      const X0 = w * 0.40 - bs - gap * 0.5;
      x.save(); x.beginPath(); x.rect(0, 0, w * 0.41, h); x.clip();
      for (let k = 0; k < 7; k++) {
        const bx = X0 - k * (bs + gap) - shift;
        x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = u * 0.12; x.strokeRect(bx, by, bs, bs);
        x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = u * 0.06;
        x.beginPath(); for (let q = 1; q < 5; q++) { x.moveTo(bx + q * bs / 5, by + u * .2); x.lineTo(bx + q * bs / 5, by + bs - u * .2); } x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = u * 0.08;
        x.beginPath(); x.moveTo(bx + bs, h * 0.5); x.lineTo(bx + bs + gap, h * 0.5); x.stroke();
      }
      x.restore();

      /* Ethereum: the pool's ring, with other people's notes inside it */
      const cx = w * 0.74, cy = h * 0.5, rr = h * 0.3;
      x.strokeStyle = '#fff'; x.lineWidth = u * 0.16; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = u * 0.07; x.beginPath(); x.arc(cx, cy, rr * 0.72, 0, Math.PI * 2); x.stroke();
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + tt * 0.12 * (k % 2 ? 1 : -1), d = rr * (0.3 + 0.12 * (k % 3));
        x.fillStyle = 'rgba(255,255,255,.7)'; const s = u * 0.32;
        x.fillRect(cx + Math.cos(a) * d - s / 2, cy + Math.sin(a) * d - s / 2, s, s);
      }

      /* the two proof paths */
      const A = [w * 0.40, h * 0.5], B = [cx - rr, cy];
      const up = (k) => [A[0] + (B[0] - A[0]) * k, h * 0.5 - Math.sin(Math.PI * k) * h * 0.26];
      const dn = (k) => [B[0] + (A[0] - B[0]) * k, h * 0.5 + Math.sin(Math.PI * k) * h * 0.26];
      const path = (fn, lit) => { x.strokeStyle = lit ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.45)"; x.lineWidth = u * (lit ? 0.12 : 0.07); x.setLineDash([u * 0.4, u * 0.35]); x.beginPath(); for (let k = 0; k <= 40; k++) { const q = fn(k / 40); k ? x.lineTo(...q) : x.moveTo(...q); } x.stroke(); x.setLineDash([]); };
      path(up, p === 1); path(dn, p === 3);

      /* the note */
      let n;
      const lastBlock = [X0 + bs / 2 - shift, h * 0.5];
      if (p === 0) n = lastBlock;
      else if (p === 1) n = up(ease(f));
      else if (p === 2) { const a = Math.PI + f * Math.PI * 1.6; n = [cx + Math.cos(a) * rr * 0.55, cy + Math.sin(a) * rr * 0.55]; }
      else n = dn(ease(f));
      const ns = u * (p === 0 ? 0.5 + 0.06 * Math.sin(tt * 4) : 0.5);
      x.fillStyle = '#F7931A'; x.fillRect(n[0] - ns / 2, n[1] - ns / 2, ns, ns);
      return true;
    },
  });
})();
