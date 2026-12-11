/* Verify v9: the visitor's own audit. Each tick prints one band of security tint into the seal beside the list (kept in
   localStorage, nothing leaves the browser); with every line ticked the Tacit mark appears in the tint. The tint drifts
   slowly while the section is on screen. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="9"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const KEY = 'tacit-verify-9';
  const items = [...root.querySelectorAll('.k9-list li')];
  const nEl = root.querySelector('[data-role="n"]'), reset = root.querySelector('[data-role="reset"]');
  const WORD = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  let done = {};
  try { done = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { done = {}; }
  const fill = items.map(() => 0); /* printed share of each band, eased towards 0 or 1 */

  function sync(save) {
    let n = 0;
    items.forEach((li) => {
      const on = !!done[li.dataset.k];
      n += on;
      li.classList.toggle('on', on);
      const b = li.querySelector('.k9-tick');
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? 'Checked' : 'Mark as checked';
    });
    nEl.textContent = WORD[n];
    reset.hidden = n === 0;
    if (save) { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* private mode */ } }
    if (A.reduce) { items.forEach((li, i) => { fill[i] = done[li.dataset.k] ? 1 : 0; }); art.draw(); }
  }
  items.forEach((li) => li.querySelector('.k9-tick').addEventListener('click', () => { done[li.dataset.k] = !done[li.dataset.k]; sync(true); }));
  reset.addEventListener('click', () => { done = {}; sync(true); });
  root.querySelectorAll('.k9-copy').forEach((b) => b.addEventListener('click', () => {
    navigator.clipboard?.writeText(b.dataset.copy).then(() => { b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1400); }, () => {});
  }));

  let lastT = 0, markA = 0;
  const art = A.art(root.querySelector('.k9-art'), {
    fps: 16,
    size: (W) => (W > 300 ? 11 : 8),
    draw(S, t) {
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      const all = items.every((li) => done[li.dataset.k]);
      items.forEach((li, i) => { const g = done[li.dataset.k] ? 1 : 0; fill[i] += (g - fill[i]) * Math.min(1, A.reduce ? 1 : dt * 4); });
      markA += ((all ? 1 : 0) - markA) * Math.min(1, A.reduce ? 1 : dt * 3);
      const c = S.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.cv.width, S.cv.height);
      const { ring, tee } = A.logo(S.cols, S.rows, S.m, 0.7);
      const pad = 2, rows = S.rows - pad * 2, band = rows / items.length;
      const shift = A.reduce ? 0 : Math.floor(t * 1.5);
      const faint = [], tint = [], ink = [], sig = [];
      for (let r = pad; r < S.rows - pad; r++) {
        const bi = Math.min(items.length - 1, Math.floor((r - pad) / band));
        const f = fill[bi];
        for (let q = pad; q < S.cols - pad; q++) {
          const idx = r * S.cols + q;
          /* security tint: two families of diagonals crossing, offset as it drifts */
          const a = (q + r + shift) % 4 === 0, b = (q - r - shift + 4000) % 4 === 0;
          const glyph = a && b ? 'X' : a ? '/' : b ? '\\' : (q + 2 * r) % 7 === 0 ? '-' : '';
          /* the band prints from the left as it fills */
          const printed = (q - pad) / (S.cols - 2 * pad) < f;
          if (markA > 0.05 && (tee[idx] > 0.35 || ring[idx] > 0.35)) {
            const mg = tee[idx] > ring[idx] ? '#' : '%';
            (tee[idx] > ring[idx] ? sig : ink).push(q, r, markA > 0.5 ? mg : glyph || '+');
            continue;
          }
          if (!glyph) continue;
          (printed ? tint : faint).push(q, r, glyph);
        }
      }
      A.paint(S, [[S.col.base, 0.22, faint], [S.col.dim, 0.85, tint], [S.col.ink, 1, ink], [S.col.sig, 1, sig]]);
      return false;
    },
  });
  sync(false);
})();
