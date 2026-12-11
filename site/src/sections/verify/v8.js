/* Verify v8: the contract inspector. The switch picks a contract; the field, the rows and the Etherscan link follow,
   and the drawing beside it writes the Tacit mark with that address's own characters, a slow line passing down it
   like a check being read. Copy buttons write the address or the command to the clipboard. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="8"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const btns = [...root.querySelectorAll('.k8-seg button')];
  const kind = $('kind'), hex = $('hex'), scan = $('scan'), rows = $('rows'), copy = $('copy'), copyCmd = $('copy-cmd');
  const NONE = (k) => [k, 'None'];
  const C = [
    { kind: 'ConfidentialPool on Ethereum', hex: '0x000000000Ed1eabD231Be41d93b719056F7febFC', scan: 'address',
      rows: [['Live on Ethereum since', '18 September 2026'], ['Deploy block', '25998736', 1], NONE('Proxy'), NONE('Upgrade path'), NONE('Pause switch'), NONE('Admin key over escrow, exits or payouts')] },
    { kind: 'TAC ERC-20 on Ethereum', hex: '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279', scan: 'token',
      rows: [['Minted by', 'The pool, and only the pool'], ['Supply', '21,000,000, fixed', 1], ['Issued', 'Once, on Bitcoin'], ['Sale or VC', 'None'], ['Recompute the supply', '<a class="link" href="https://tacit.finance/verify.html" rel="noopener">tacit.finance/verify.html</a>']] },
    { kind: 'EVM pool', hex: '0x000000c2A20657CE25f2Ba99737933D031AFBEE9', scan: 'address',
      rows: [['Live on', 'Ethereum, Base and Robinhood Chain'], ['Address', 'The same on each chain'], ['A private transfer', 'About 340k gas'], ['Key ceremony', '176 contributions from 120 keys'], ['Ceremony sealed with', 'Bitcoin block 968,840']] },
    { kind: 'TAC asset id on Bitcoin', hex: '0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b', scan: '',
      rows: [['Genesis block', '948242', 1], ['Issued', '7 May 2026'], ['Supply', '21,000,000, fixed', 1], ['Mint authority', 'Zero'], ['Recompute the supply', '<a class="link" href="https://tacit.finance/verify.html" rel="noopener">tacit.finance/verify.html</a>']] },
  ];
  let at = 0, swapT = -1, prevHex = C[0].hex;

  function show(i) {
    if (i === at && swapT >= 0) return;
    prevHex = C[at].hex; at = i; swapT = 0;
    const c = C[i];
    btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    kind.textContent = c.kind; hex.textContent = c.hex;
    scan.hidden = !c.scan;
    if (c.scan) scan.href = `https://etherscan.io/${c.scan}/${c.hex}`;
    rows.innerHTML = c.rows.map(([dt, dd, n]) => `<div><dt>${dt}</dt><dd${n ? ' class="n"' : ''}>${dd}</dd></div>`).join('');
    copy.textContent = 'Copy';
    if (A.reduce) art.draw();
  }
  btns.forEach((b, k) => b.addEventListener('click', () => show(k)));
  const clip = (btn, text) => {
    navigator.clipboard?.writeText(text).then(() => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1600); }, () => {});
  };
  copy.addEventListener('click', () => clip(copy, C[at].hex));
  copyCmd.addEventListener('click', () => clip(copyCmd, 'node tools/verify-live.mjs'));

  let lastT = 0;
  const art = A.art(root.querySelector('.k8-art'), {
    fps: 20,
    size: (W) => (W > 520 ? 10 : 9),
    draw(S, t) {
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      if (swapT >= 0) swapT += A.reduce ? 9 : dt;
      const c = S.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.cv.width, S.cv.height);
      const { ring, tee } = A.logo(S.cols, S.rows, S.m);
      const cur = C[at].hex.slice(2), old = prevHex.slice(2);
      const scanR = A.reduce ? -9 : ((t / 5) % 1) * (S.rows + 8) - 4;
      const dim = [], ink = [], sig = [], faint = [];
      let i = 0;
      for (let r = 0; r < S.rows; r++) for (let q = 0; q < S.cols; q++) {
        const idx = r * S.cols + q, a = ring[idx], b = tee[idx];
        if (a < 0.3 && b < 0.3) continue;
        /* the new address writes itself in from left to right over half a second */
        const done = swapT < 0 || swapT * 2.2 > q / S.cols;
        const s = done ? cur : old;
        const ch = s[i++ % s.length];
        const near = Math.abs(r - scanR) < 1.5;
        if (b >= 0.3 && b >= a) sig.push(q, r, ch);
        else if (near) ink.push(q, r, ch);
        else (a > 0.6 ? dim : faint).push(q, r, ch);
      }
      A.paint(S, [[S.col.base, 0.5, faint], [S.col.dim, 0.9, dim], [S.col.ink, 1, ink], [S.col.sig, 1, sig]]);
      return false;
    },
  });
  show(0);
})();
