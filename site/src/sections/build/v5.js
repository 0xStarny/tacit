/* Build, direction 5: the farm feed's live answer, trimmed to the fields the farm list uses, with its status and time. */
(() => {
  const v = document.querySelector('#build > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const out = v.querySelector('[data-bd5="json"]'), meta = v.querySelector('[data-bd5="meta"]');
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function paint(o, ind) {
    const pad = '  '.repeat(ind);
    if (Array.isArray(o)) return '[\n' + o.map((x) => pad + '  ' + paint(x, ind + 1)).join(',\n') + '\n' + pad + ']';
    if (o && typeof o === 'object') return '{\n' + Object.entries(o).map(([k, x]) => `${pad}  <span class="k">"${esc(k)}"</span>: ${paint(x, ind + 1)}`).join(',\n') + '\n' + pad + '}';
    return typeof o === 'string' ? `<span class="s">"${esc(o)}"</span>` : `<span class="s">${esc(o)}</span>`;
  }
  function render() {
    const f = D5.S.farm;
    if (!f) {
      if (D5.bad.farm) { out.textContent = 'The farm feed did not answer just now. It shows here again once it does.'; meta.textContent = 'No answer'; }
      return;
    }
    const trim = {
      network: f.network,
      epoch: f.epoch && { active: f.epoch.active, ratePerDayTac: f.epoch.ratePerDayTac, periodFinish: f.epoch.periodFinish },
      pools: (f.pools || []).map((p) => ({ pid: p.pid, pair: p.pair, tacPerDayForPool: p.tacPerDayForPool, feeBps: p.feeBps })),
      block: f.block,
      updatedAt: f.updatedAt,
    };
    out.innerHTML = paint(trim, 0);
    const m = D5.S.farmMeta, at = D5.at.farm;
    meta.textContent = (m ? `${m.status}, ${m.ms} ms` : '200') + (at ? ', read at ' + D5.fmt.clock(at) : '');
  }
  D5.on('farm', render);
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if ((d.section === 'build' || d.section === '*') && !v.hidden) D5.need(['farm']);
  });
})();
