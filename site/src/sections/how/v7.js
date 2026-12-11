/* How it works v7: one quiet scene in characters. Bitcoin's blocks on the left, the pool's ring on the right, the proof
   paths between them; the orange note (the only orange) sits where the step the visitor picked puts it. No autoplay:
   the tabs move it, slowly. */
(() => {
  const root = document.querySelector('#how > .v[data-v="7"]');
  if (!root || !window.Z7) return;
  const tabs = [...root.querySelectorAll('.z7w-steps .box-tabs a')];
  const say = root.querySelector('.z7w-say');
  const SAY = [
    'Your note sits on Bitcoin with its amount sealed.',
    'A zero-knowledge proof carries it to Ethereum.',
    'You swap, borrow, farm or pay, without gas.',
    'A proof of the pool brings it home to Bitcoin.',
  ];
  const GO = 3.5;                    /* seconds the note takes to cross */
  let step = 0, since = 0, lastT = -1;
  function set(k) {
    step = (k + 4) % 4; since = 0;
    tabs.forEach((a, i) => { const on = i === step; on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(on)); });
    say.textContent = SAY[step];
    if (Z7.reduce) art.draw();
  }
  tabs.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); set(i); }));
  root.querySelector('.z7w-steps .box-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); set(step + (e.key === 'ArrowRight' ? 1 : -1)); tabs[step].focus();
  });
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

  const art = Z7.art(root.querySelector('.z7w-scene'), {
    section: 'how', res: 0.5, fps: 20,
    size: (W) => (W > 900 ? 12 : W > 500 ? 10 : 9),
    draw(S, t) {
      const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      since += dt;
      const x = S.sx, w = S.src.width, h = S.src.height, u = Math.min(w / 16, h / 8);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      x.lineCap = 'round'; x.lineJoin = 'round';
      const tt = Z7.reduce ? 0 : t, f = Z7.reduce ? 1 : ease(since / GO);

      /* Bitcoin: a short strip of blocks, still */
      const bs = u * 1.05, gap = u * 0.42, by = h * 0.5 - bs / 2;
      const X0 = w * 0.38 - bs - gap * 0.5;
      for (let k = 0; k < 4; k++) {
        const bx = X0 - k * (bs + gap);
        x.globalAlpha = 1 - k * 0.22;
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = u * 0.08; x.strokeRect(bx, by, bs, bs);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = u * 0.06;
        x.beginPath(); x.moveTo(bx + bs, h * 0.5); x.lineTo(bx + bs + gap, h * 0.5); x.stroke();
      }
      x.globalAlpha = 1;

      /* Ethereum: the pool's ring, a few other notes turning slowly inside */
      const cx = w * 0.72, cy = h * 0.5, rr = h * 0.3;
      x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = u * 0.1; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6 + tt * 0.05 * (k % 2 ? 1 : -1), d = rr * (0.3 + 0.14 * (k % 3));
        x.fillStyle = 'rgba(255,255,255,.4)'; const s = u * 0.28;
        x.fillRect(cx + Math.cos(a) * d - s / 2, cy + Math.sin(a) * d - s / 2, s, s);
      }

      /* the two proof paths, the one in use a little brighter */
      const A = [w * 0.38, h * 0.5], B = [cx - rr, cy];
      const up = (k) => [A[0] + (B[0] - A[0]) * k, h * 0.5 - Math.sin(Math.PI * k) * h * 0.24];
      const dn = (k) => [B[0] + (A[0] - B[0]) * k, h * 0.5 + Math.sin(Math.PI * k) * h * 0.24];
      const path = (fn, lit) => { x.strokeStyle = lit ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)'; x.lineWidth = u * 0.06; x.setLineDash([u * 0.4, u * 0.45]); x.beginPath(); for (let k = 0; k <= 40; k++) { const q = fn(k / 40); k ? x.lineTo(...q) : x.moveTo(...q); } x.stroke(); x.setLineDash([]); };
      path(up, step === 1); path(dn, step === 3);

      /* the note */
      const lastBlock = [X0 + bs / 2, h * 0.5];
      let n;
      if (step === 0) n = lastBlock;
      else if (step === 1) n = up(f);
      else if (step === 2) { const a = Math.PI + tt * 0.12; n = [cx + Math.cos(a) * rr * 0.55, cy + Math.sin(a) * rr * 0.55]; }
      else n = f >= 1 ? lastBlock : dn(f);
      const ns = u * 0.45;
      x.fillStyle = '#F7931A'; x.fillRect(n[0] - ns / 2, n[1] - ns / 2, ns, ns);
      return true;
    },
  });
  set(0);
})();
