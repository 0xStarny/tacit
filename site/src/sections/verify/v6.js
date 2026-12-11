/* Verify v6: the contract switch picks a contract; the address, the Etherscan link and the three rows follow. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="6"]');
  if (!root) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const btns = [...root.querySelectorAll('.c6-seg button')];
  const kind = $('kind'), hex = $('hex'), scan = $('scan'), rows = $('rows'), copy = $('copy');
  const C = [
    { kind: 'ConfidentialPool', hex: '0x000000000Ed1eabD231Be41d93b719056F7febFC', scan: 'address',
      rows: [['Proxy', 'None'], ['Upgrade path', 'None'], ['Admin key', 'None']] },
    { kind: 'TAC ERC-20', hex: '0xA1313eb9f3A445606D9583bcAc3ebeB56a858279', scan: 'token',
      rows: [['Supply', '21,000,000, fixed'], ['Minted by', 'The pool only'], ['Sale or VC', 'None']] },
    { kind: 'EVM pool', hex: '0x000000c2A20657CE25f2Ba99737933D031AFBEE9', scan: 'address',
      rows: [['Live on', 'Ethereum, Base, Robinhood Chain'], ['Address', 'Same on each chain'], ['Key ceremony', '176 contributions']] },
  ];
  let at = 0;
  function show(i) {
    at = i;
    const c = C[i];
    btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    kind.textContent = c.kind; hex.textContent = c.hex;
    scan.href = `https://etherscan.io/${c.scan}/${c.hex}`;
    rows.innerHTML = c.rows.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('');
    copy.textContent = 'Copy';
  }
  btns.forEach((b, k) => b.addEventListener('click', () => show(k)));
  copy.addEventListener('click', () => {
    navigator.clipboard?.writeText(C[at].hex).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); }, () => {});
  });
  show(0);
})();
