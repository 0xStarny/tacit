(() => {
  const page = document.querySelector('.page[data-page="borrow"]');
  if (!page) return;
  const $ = (s, r = page) => r.querySelector(s);
  const $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const T = () => window.Tacit;
  const pct = (x, d = 1) => (isFinite(x) ? (x * 100).toFixed(d).replace(/\.0+$/, '') + '%' : 'None');
  const usd = (x) => (isFinite(x) && x > 0 ? '$' + T().fmtUsd(x) : 'None');

  /* each market's terms, as deployed (CollateralEngine for BTC, TacVaults for TAC) */
  const MARKET = {
    btc: { coll: 'btc', debt: () => 'cusd', max: 1 / 1.5, liq: 1 / 1.3, warn: 1 / 1.75, fee: 0, min: 0, unit: 'BTC' },
    tac: { coll: 'tac', debt: (m) => $('[data-role="debt-ab"]', m.act).dataset.asset, max: 1 / 3.5, liq: 1 / 2, red: 1 / 4, warn: 1 / 4, fee: 0.01, min: { tacd: 100, tace: 0.04 }, unit: 'TAC' },
  };
  for (const k of Object.keys(MARKET)) {
    MARKET[k].act = $(`.box:not(.bw-pos) [data-market="${k}"]`) || $$(`[data-market="${k}"]`).find((n) => !n.classList.contains('bw-pos'));
    MARKET[k].pos = $(`.bw-pos[data-market="${k}"]`);
    MARKET[k].mode = 'borrow';
  }

  const num = (i) => parseFloat(i?.value) || 0;
  const setNum = (i, v) => { i.value = v > 0 ? String(+v.toPrecision(6)) : ''; };
  const zone = (m, ltv) => (ltv >= m.liq ? 'liq' : ltv >= m.warn ? 'warn' : '');
  function risk(m, ltv) {
    if (!(ltv > 0)) return ['', ''];
    if (ltv > m.max) return ['Over the maximum', 'liq'];
    if (m.red && ltv >= m.red) return ['Open to redemption', 'warn'];
    if (ltv >= m.warn) return ['High risk', 'warn'];
    if (ltv >= m.max * 0.6) return ['Medium risk', ''];
    return ['Low risk', ''];
  }

  /* everything the box and the panel show, from the two amounts and live prices */
  function sync(k, from) {
    const m = MARKET[k], act = m.act, pos = m.pos;
    const cIn = $('[data-role="coll"]', act), dIn = $('[data-role="debt"]', act), slide = $('[data-role="ltv-in"]', act);
    const debtId = m.debt(m), pc = T().usdOf(m.coll), pd = T().usdOf(debtId);
    const have = !!(pc && pd);
    const on = m.mode === 'borrow';
    const coll = on ? num(cIn) : 0, collUsd = coll * (pc || 0);
    const span = +$('[data-role="ltv"]', act).dataset.span;

    if (from === 'slide' && have) setNum(dIn, ((+slide.value / 1000) * m.max * collUsd) / pd);
    if (from && from.r && have) setNum(dIn, (collUsd / from.r) / pd / (1 + m.fee));
    const debt = on ? num(dIn) : 0;
    T().usdLine(cIn.closest('.fld')); T().usdLine(dIn.closest('.fld'));
    const total = debt * (1 + m.fee), debtUsd = total * (pd || 0);
    const ltv = have && collUsd > 0 ? debtUsd / collUsd : 0;
    if (from !== 'slide') slide.value = String(Math.round(Math.min(1, ltv / m.max) * 1000));
    slide.disabled = !(coll > 0 && have);

    /* the slider: the fill runs to where the loan stands, on a track that spans 0 to `span` loan to value */
    $('[data-role="fill"]', act).style.width = Math.min(100, (ltv / span) * 100) + '%';
    $('[data-role="ltv-v"]', act).textContent = pct(ltv);
    const [rl, rz] = risk(m, ltv), r = $('[data-role="risk"]', act);
    r.textContent = rl; r.dataset.z = rz;
    $$('[data-role="ratio"] button, [data-role="share"] button', act).forEach((b) => b.setAttribute('aria-pressed', 'false'));

    /* the max you can borrow on this collateral */
    const maxDebt = have ? (collUsd * m.max) / pd / (1 + m.fee) : 0;
    const mx = $('[data-max]', act);
    mx.textContent = 'Max ' + T().fmtNum(maxDebt);
    mx.dataset.v = String(maxDebt);

    /* rows under the slider */
    const liqPx = coll > 0 && debtUsd > 0 ? debtUsd / (coll * m.liq) : NaN;
    $('[data-role="liq"]', act).textContent = isFinite(liqPx) ? `${usd(liqPx)}, ${pct(1 - liqPx / pc, 0)} below` : 'None';
    if (k === 'btc') {
      const ws = T().usdOf('wsteth');
      $('[data-role="bond"]', act).textContent = coll > 0 && ws ? `${T().fmtNum((collUsd * 1.5) / ws)} wstETH` : 'None';
    } else {
      $('[data-role="fee"]', act).textContent = debt > 0 ? `${T().fmtNum(debt * m.fee)} ${T().assets[debtId].sym}, once` : '1%, once';
      const min = m.min[debtId];
      $('[data-role="min"]', pos).textContent = `${min} ${T().assets[debtId].sym}`;
    }

    /* the panel: what the loan becomes */
    const sym = T().assets[debtId].sym, z = zone(m, ltv);
    const put = (key, text, zz = '') => { const c = $(`[data-k="${key}"]`, pos); if (c) { c.textContent = text; c.dataset.z = zz; } };
    put('coll', `${T().fmtNum(coll)} ${m.unit}`);
    put('debt', `${T().fmtNum(total)} ${sym}`);
    put('ltv', pct(ltv), z);
    put('ratio', ltv > 0 ? pct(1 / ltv, 0) : 'None', z);
    put('liq', usd(liqPx), z);
    if (k === 'tac') {
      put('red', coll > 0 && debtUsd > 0 ? usd(debtUsd / (coll * m.red)) : 'None', ltv >= m.red ? 'warn' : '');
      const d0 = $('[data-k="debt0"]', pos); if (d0) d0.textContent = `0 ${sym}`;
    }
    /* the gauge: today's price on the right, the liquidation price marked, the room between them */
    const room = isFinite(liqPx) && pc ? Math.max(0, 1 - liqPx / pc) : NaN, w = (v) => Math.max(0, Math.min(100, v * 100)) + '%';
    $('[data-role="room-v"]', pos).textContent = isFinite(room) ? `${pct(room, 0)} fall` : 'None';
    $('[data-role="room-v"]', pos).dataset.z = isFinite(room) ? (room < 0.15 ? 'liq' : room < 0.3 ? 'warn' : '') : '';
    const liqW = isFinite(room) ? 1 - room : 0;
    if (k === 'tac') {
      const redPx = coll > 0 && debtUsd > 0 ? debtUsd / (coll * m.red) : NaN, redW = isFinite(redPx) ? Math.min(1, redPx / pc) : 0;
      $('[data-role="room-red"]', pos).style.width = w(liqW);
      $('[data-role="room-amb"]', pos).style.width = w(Math.max(0, redW - liqW));
      $('[data-role="room-ok"]', pos).style.width = w(1 - Math.max(liqW, redW));
    } else {
      $('[data-role="room-red"]', pos).style.width = w(liqW);
      $('[data-role="room-ok"]', pos).style.width = w(1 - liqW);
    }
    if (!isFinite(room)) $$('.bw-room-bar i', pos).forEach((i) => (i.style.width = '0%'));
    $('[data-role="room-l"]', pos).textContent = isFinite(liqPx) ? `Liquidated at ${usd(liqPx)}` : 'Liquidation price';
    $('[data-role="room-r"]', pos).textContent = pc ? `${m.unit} now ${usd(pc)}` : 'Price now';
    $('[data-role="state"]', pos).textContent = coll > 0 || debt > 0 ? 'Preview' : k === 'btc' ? 'No loan yet' : 'No vault yet';
    $('[data-role="px"]', pos).textContent = pc ? `$${T().fmtUsd(pc)} a ${m.unit}` : loaded ? 'Unavailable here' : 'Loading';

    /* the button: an amount, then a debt within the maximum and above the smallest */
    const go = $('.go', act);
    if (m.mode === 'borrow') {
      const min = m.min && m.min[debtId];
      go.dataset.idle = !(coll > 0) ? 'Enter an amount' : !(debt > 0) ? 'Enter what you borrow' : ltv > m.max ? 'Over the maximum' : min && debt < min ? `At least ${min} ${sym}` : '';
      const idle = !!go.dataset.idle;
      go.classList.toggle('idle', idle);
      go.textContent = idle ? go.dataset.idle : T().session.in ? go.dataset.in : go.dataset.out;
    } else {
      delete go.dataset.idle;
      T().refreshGo();
    }
  }

  /* wiring, for each market */
  for (const k of Object.keys(MARKET)) {
    const m = MARKET[k], act = m.act;
    act.addEventListener('input', (e) => {
      if (e.target.matches('[data-role="ltv-in"]')) sync(k, 'slide');
      else if (e.target.matches('.fld-amt')) sync(k, 'type');
    });
    act.addEventListener('click', (e) => {
      const mx = e.target.closest('[data-max]');
      if (mx) { setNum($('[data-role="debt"]', act), +mx.dataset.v * 0.999999); sync(k, 'type'); return; }
      const f = e.target.closest('[data-fill]');
      if (f) requestAnimationFrame(() => sync(k, 'type'));
    });
    act.addEventListener('tacit:seg', (e) => {
      const g = e.target.closest('[data-role]');
      if (!g) return;
      const v = e.detail.value;
      if (g.dataset.role === 'mode') {
        m.mode = v;
        $$('[data-mode]', act).forEach((x) => (x.hidden = x.dataset.mode !== v));
        $('[data-role="ltv"]', act).hidden = v !== 'borrow';
        $$('[data-role="liq"], [data-role="bond"], [data-role="fee"]', act).forEach((d) => (d.closest('div').hidden = v !== 'borrow'));
        const go = $('.go', act);
        go.dataset.out = v === 'borrow' ? 'Sign in to borrow' : 'Sign in to repay';
        go.dataset.in = v === 'borrow' ? (k === 'btc' ? 'Review loan' : 'Review vault') : 'Review repayment';
        go.dataset.action = v === 'borrow' ? (k === 'btc' ? 'Lock and borrow' : 'Deposit and borrow') : 'Repay';
        const hint = $('[data-role="hint"]', act);
        if (hint) hint.textContent = v === 'borrow' ? 'Lock BTC at your own address, borrow private dollars.' : 'Repay the debt, then take your BTC back.';
        sync(k);
      }
      if (g.dataset.role === 'ratio') { sync(k, { r: +v }); setPressed(g, v); }
      if (g.dataset.role === 'share') {
        const s = $('[data-role="ltv-in"]', act);
        s.value = String(Math.round(+v * 1000));
        sync(k, 'slide'); setPressed(g, v);
      }
    });
    act.addEventListener('tacit:pick', () => {
      const ra = $('[data-role="repay-ab"]', act);
      if (ra) T().assetBtn(ra, m.debt(m));
      sync(k);
    });
  }
  const setPressed = (g, v) => $$('button', g).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));

  let loaded = false;
  document.addEventListener('tacit:prices', () => { loaded = true; sync('btc'); sync('tac'); });
  document.addEventListener('tacit:session', () => { sync('btc'); sync('tac'); });
  document.addEventListener('tacit:view', (e) => { if (e.detail.page === 'borrow') { sync('btc'); sync('tac'); } });

  /* the panel's lists and how each market works */
  const steps = (rows) => `<dl class="rows steps">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  const OPEN = {
    loans: () => T().dialog('Your loans', T().session.in
      ? `<div class="empty"><b>No locks or loans yet</b><p>Each lock shows its next step here: post the bond, mint cBTC, borrow, repay, take your BTC back.</p></div>`
      : `<div class="empty"><b>Sign in to see your loans</b><p>Each lock, its bond, its debt and its liquidation price.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
    vault: () => T().dialog('Your vault', T().session.in
      ? `<div class="empty"><b>Nothing deposited yet</b><p>Your collateral, debt, ratio and liquidation price show here once you put up TAC.</p></div>`
      : `<div class="empty"><b>Sign in to see your vault</b><p>Collateral, debt, ratio and liquidation price.</p><button type="button" class="btn btn-ink btn-sm" data-sign>Sign in</button></div>`),
    'how-btc': () => T().dialog('Borrowing against BTC', `
      <p class="dlg-lead">A collateralised debt position: your BTC backs private dollars, and stays at your own address the whole time.</p>
      ${steps([
        ['Lock', 'BTC goes to a Taproot address only you can spend from'],
        ['Bond', 'wstETH worth 1.5x the lock, so spending it would cost more than it gains'],
        ['Mint', 'The pool mints as much cBTC as you locked'],
        ['Borrow', 'cUSD against the cBTC, up to 66.7% of its value'],
        ['Repay', 'Burn the cUSD, then the cBTC, and your lock and bond come back'],
      ])}
      <p class="dlg-lead">Under 130% collateral, anyone can repay the debt and take the cBTC. Liquidations wait 6 hours after a price feed changes, so a feed glitch cannot liquidate you at once.</p>`),
    'how-tac': () => T().dialog('Borrowing against TAC', `
      <p class="dlg-lead">A vault: put up TAC, borrow TACD (dollars) or TACE (ether). No interest, one 1% fee when you borrow.</p>
      ${steps([
        ['Over 400%', 'Safe from redemption'],
        ['Under 400%', 'Open to redemption: a TACD or TACE holder can swap it for your TAC at its price, and your debt falls by as much'],
        ['Under 350%', 'No new borrowing, no TAC out'],
        ['Under 200%', 'Auctioned for an hour; only you can bid for the first 30 minutes'],
      ])}
      <p class="dlg-lead">The price comes from the TAC pools over several hours, so a brief dip does not liquidate you. Parameter changes are announced 2 to 3 days ahead.</p>`),
  };
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && OPEN[b.dataset.open]) OPEN[b.dataset.open]();
  });

  const boot = () => { sync('btc'); sync('tac'); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
