/* Verify v7: the code window's contract tabs pick a contract; the address, the Etherscan link and the three lines follow. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="7"]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('.z7v-head .box-tabs a')];
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const hex = $('hex'), scan = $('scan'), file = $('file').querySelector('code'), copy = $('copy');
  const C = [
    { hex: '0x000000000Ed1eabD231Be41d93b719056F7febFC', scan: 'address', rows: [['proxy', 'none'], ['upgrade path', 'none'], ['admin key', 'none']] },
    { hex: '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279', scan: 'token', rows: [['supply', '21,000,000, fixed'], ['minted by', 'the pool only'], ['sale or VC', 'none']] },
    { hex: '0x000000c2A20657CE25f2Ba99737933D031AFBEE9', scan: 'address', rows: [['live on', 'Ethereum, Base, Robinhood Chain'], ['address', 'same on each chain'], ['key ceremony', '176 contributions']] },
  ];
  const pad = Math.max(...C.flatMap((c) => c.rows.map((r) => r[0].length))) + 3;
  let at = 0;
  function show(i) {
    at = i;
    const c = C[i];
    tabs.forEach((a, k) => { k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === i)); });
    hex.textContent = c.hex;
    scan.href = `https://etherscan.io/${c.scan}/${c.hex}`;
    file.innerHTML = c.rows.map(([k, v]) => `<b>${k}</b>${' '.repeat(pad - k.length)}${v}`).join('\n');
    copy.textContent = 'Copy';
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); show(k); }));
  root.querySelector('.z7v-head .box-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); show((at + (e.key === 'ArrowRight' ? 1 : -1) + C.length) % C.length); tabs[at].focus();
  });
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(C[at].hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
  show(0);
})();
