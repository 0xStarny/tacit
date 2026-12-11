/* Build, direction 5: one public read (the farm feed), shown two ways: as the app lists it, and as the API sends it
   (trimmed). Every figure comes from the response or the app's own price read; a failed read shows a quiet word. */
(() => {
  const v = document.querySelector('#build > .v[data-v="5"]');
  if (!v || !window.D5) return;
  const q = (k) => v.querySelector(`[data-bd5="${k}"]`);
  const out = q('json'), meta = q('meta'), list = q('farms');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n, d) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });

  /* the two readings, as the app's box tabs */
  const tabs = [...v.querySelectorAll('[data-bd5-tab]')];
  function pick(k) {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.bd5Tab === k)));
    v.querySelectorAll('[data-bd5-view]').forEach((p) => (p.hidden = p.dataset.bd5View !== k));
  }
  tabs.forEach((t) => t.addEventListener('click', () => pick(t.dataset.bd5Tab)));

  function paint(o, ind) {
    const pad = '  '.repeat(ind);
    if (Array.isArray(o)) return '[\n' + o.map((x) => pad + '  ' + paint(x, ind + 1)).join(',\n') + '\n' + pad + ']';
    if (o && typeof o === 'object') return '{\n' + Object.entries(o).map(([k, x]) => `${pad}  <span class="k">"${esc(k)}"</span>: ${paint(x, ind + 1)}`).join(',\n') + '\n' + pad + '}';
    return typeof o === 'string' ? `<span class="s">"${esc(o)}"</span>` : `<span class="s">${esc(o)}</span>`;
  }
  const icon = (k) => `<img src="assets/tokens/${k}.${k === 'spx' ? 'webp' : 'svg'}" alt="">`;
  const set = (k, t) => { const el = q(k); if (el && el.textContent !== t) el.textContent = t; };

  function render() {
    const f = D5.S.farm;
    if (!f) {
      if (D5.bad.farm) {
        ['net', 'count', 'day', 'ends', 'block'].forEach((k) => set(k, 'unavailable'));
        list.innerHTML = '<p class="bd5-wait">The farm feed did not answer just now. It shows here again once it does.</p>';
        out.textContent = 'The farm feed did not answer just now. It shows here again once it does.';
        meta.textContent = 'No answer';
      }
      return;
    }
    const pools = f.pools || [];
    set('net', f.network ? String(f.network) : 'unavailable');
    set('count', String(pools.length));
    const day = pools.reduce((s, p) => s + (Number(p.tacPerDayForPool) || 0), 0);
    set('day', day > 0 ? num(day, 2) + ' TAC' : 'unavailable');
    const end = Number(f.epoch?.periodFinish);
    set('ends', end > 0 ? (end * 1000 > Date.now() ? D5.fmt.short(end - Date.now() / 1000) : 'ended') : 'unavailable');
    set('block', f.block > 0 ? D5.fmt.int(f.block) : 'unavailable');

    const rows = D5.farms() || [];
    list.innerHTML = rows.map((r) => `
      <div class="d5-r bd5-f">
        <span class="d5-ic two">${(r.icons.length ? r.icons : []).map(icon).join('')}</span>
        <span class="d5-n"><b>${esc(r.name)}</b><small>Swap fee ${r.feeBps > 0 ? (r.feeBps / 100).toFixed(2) + '%' : 'unavailable'}</small></span>
        <span class="d5-v"><b>${esc(num(r.day, 2))}</b><span class="d5-u">TAC a day</span>${r.apr != null && isFinite(r.apr) ? `<br><b>${esc(D5.fmt.pct(r.apr))}</b><span class="d5-u">APR</span>` : ''}</span>
      </div>`).join('');

    const trim = {
      network: f.network,
      epoch: f.epoch && { active: f.epoch.active, ratePerDayTac: f.epoch.ratePerDayTac, periodFinish: f.epoch.periodFinish },
      pools: pools.map((p) => ({ pid: p.pid, pair: p.pair, tacPerDayForPool: p.tacPerDayForPool, feeBps: p.feeBps })),
      block: f.block,
      updatedAt: f.updatedAt,
    };
    out.innerHTML = paint(trim, 0);
    const m = D5.S.farmMeta, at = D5.at.farm;
    meta.textContent = (m ? `${m.status}, ${m.ms} ms` : '200') + (at ? ', read at ' + D5.fmt.clock(at) : '');
  }
  D5.on('farm', render);
  D5.on('px', () => { if (D5.S.farm) render(); });
  document.addEventListener('tacit:show', (e) => {
    const d = e.detail || {};
    if ((d.section === 'build' || d.section === '*') && !v.hidden) D5.need(['farm', 'px']);
  });
})();
