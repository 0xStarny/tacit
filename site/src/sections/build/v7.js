/* Build v7: each paper drawn as a sheet of characters (a title block, then lines of text as glyph runs, no words),
   brighter under the pointer; the band of names repeats itself so it can run without a seam. */
(() => {
  const root = document.querySelector('#build > .v[data-v="7"]');
  if (!root || !window.Z7) return;

  const row = root.querySelector('.z7b-row');
  if (row && !Z7.reduce) [...row.children].forEach((a) => { const b = a.cloneNode(true); b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1; row.append(b); });

  root.querySelectorAll('.z7b-paper').forEach((paper) => {
    const seed = +paper.dataset.seed || 1;
    let hot = false;
    const rnd = (n) => { const x = Math.sin(seed * 97.13 + n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const a = Z7.art(paper.querySelector('.z7b-sheet'), {
      section: 'build', res: 'cell', still: true,
      size: (W) => (W > 260 ? 10 : 9),
      draw(S) {
        const { cols: C, rows: R, ctx, m, col } = S;
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
        const edge = [], head = [], text = [], mark = [];
        const x0 = 2, x1 = C - 3, y0 = 1, y1 = R - 2;
        for (let c = x0; c <= x1; c++) { edge.push(c, y0, c === x0 || c === x1 ? '+' : '-'); edge.push(c, y1, c === x0 || c === x1 ? '+' : '-'); }
        for (let r = y0 + 1; r < y1; r++) { edge.push(x0, r, '|'); edge.push(x1, r, '|'); }
        const L = x0 + 3, Rr = x1 - 3;
        /* the ring and t, small, top left */
        const ring = ['/-\\', '|t|', '\\-/'];
        ring.forEach((s, r) => [...s].forEach((ch, c) => (ch === 't' ? mark : edge).push(L + c, y0 + 2 + r, ch)));
        let r = y0 + 7;
        const tw = Math.floor((Rr - L) * (0.55 + rnd(1) * 0.3));
        for (let c = L; c < L + tw; c++) head.push(c, r, '#');
        r += 1;
        const tw2 = Math.floor(tw * (0.4 + rnd(2) * 0.4));
        for (let c = L; c < L + tw2; c++) head.push(c, r, '#');
        r += 3;
        let n = 3;
        while (r < y1 - 1) {
          const para = 3 + Math.floor(rnd(n++) * 4);
          for (let k = 0; k < para && r < y1 - 1; k++, r++) {
            const end = k === para - 1 ? L + Math.floor((Rr - L) * (0.3 + rnd(n++) * 0.5)) : Rr;
            let c = L;
            while (c < end) {
              const wl = 2 + Math.floor(rnd(n++) * 7);
              for (let q = 0; q < wl && c < end; q++, c++) text.push(c, r, rnd(n + q) > 0.7 ? '=' : '~');
              c++;
            }
          }
          r += 1;
        }
        Z7.paint(ctx, m, [[col.base, hot ? 0.7 : 0.45, edge], [col.ink, hot ? 1 : 0.8, head], [col.base, hot ? 0.85 : 0.5, text], [col.sig, 1, mark]]);
      },
    });
    paper.addEventListener('pointerenter', () => { hot = true; a.draw(); });
    paper.addEventListener('pointerleave', () => { hot = false; a.draw(); });
  });
})();
