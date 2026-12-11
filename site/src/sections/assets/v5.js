/* Assets, direction 5: the farm list, read live from tacit.finance's public farm data and laid out as the DeFi page
   lays it out (TAC a day, APR worked out the app's way). Nothing is shown when the read fails but a quiet line. */
(() => {
  const v = document.querySelector('#assets > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const list = v.querySelector('[data-as5="farms"]'), epoch = v.querySelector('[data-as5="epoch"]');
  const KEY = { 0: 'teth-tac', 1: 'teth-cusd', 2: 'teth-cbtc', 1000: 'spx-tac', 1001: 'teth-spx' };
  const icon = (id) => `assets/tokens/${id}${id === 'spx' ? '.webp' : '.svg'}`;
  const fmt = D5.fmt;
  const day = (n) => (n >= 100 ? fmt.int(n) : n.toLocaleString('en-US', { maximumFractionDigits: 1 })) + ' TAC';

  function render() {
    const f = D5.farms();
    if (!f) {
      if (D5.bad.farm) list.innerHTML = '<p class="as5-empty">tacit.finance\'s farm data did not answer. The rates show again once it does.</p>';
      return;
    }
    list.innerHTML = f.map((p) => {
      const ic = p.icons.length ? `<span class="d5-ic${p.icons.length > 1 ? ' two' : ''}">${p.icons.map((i) => `<img src="${icon(i)}" alt="">`).join('')}</span>` : '<span class="d5-ic"></span>';
      const from = p.pid === 1000 ? 'Private, from SPX and TAC' : 'Private, from ETH';
      const href = KEY[p.pid] ? `#/defi/farm?p=${KEY[p.pid]}` : '#/defi';
      return `<a class="as5-fr" href="${href}">${ic}<span class="d5-n"><b>${p.name}</b><small>${from}</small></span>`
        + `<span class="as5-d">${p.idle ? 'Paused' : day(p.day)}</span><span class="as5-a">${p.apr != null && !p.idle ? fmt.pct(p.apr) : ''}</span></a>`;
    }).join('');
    const end = Number(D5.S.farm?.epoch?.periodFinish) || 0, left = end - Date.now() / 1000;
    epoch.textContent = left > 0 ? `This epoch pays until ${new Date(end * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}, in ${fmt.short(left)}` : 'TAC every second, no lock';
  }
  D5.on('farm', render);
  D5.on('px', render);
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if ((d.section === 'assets' || d.section === '*') && !v.hidden) D5.need(['farm', 'px', 'tip']);
  });
})();
