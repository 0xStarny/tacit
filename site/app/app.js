/* Tacit app prototype. Holds no keys and sends nothing: every flow is drawn, none is executed. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} },
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------------- assets ---------------- */
  const A = {
    eth: { t: 'ETH', mk: 'eth', d: 'In your wallet' },
    usdt: { t: 'USDT', mk: 'usdt', d: 'In your wallet' },
    usdc: { t: 'USDC', mk: 'usdc', d: 'In your wallet' },
    btc: { t: 'BTC', mk: 'btc', d: 'On Bitcoin' },
    teth: { t: 'tETH', mk: 'teth', d: 'ETH, one for one' },
    tac: { t: 'TAC', mk: 'tac', d: 'Private money, born on Bitcoin' },
    cbtc: { t: 'cBTC', mk: 'cbtc', d: 'Your bitcoin, private on Ethereum' },
    cusd: { t: 'cUSD', mk: 'cusd', d: 'A dollar backed by bitcoin' },
    pusdt: { t: 'USDT', mk: 'usdt', d: 'Private dollars, one for one', sub: 'private' },
    pusdc: { t: 'USDC', mk: 'usdc', d: 'Private dollars, one for one', sub: 'private' },
  };
  const PRIVATE = ['teth', 'tac', 'cbtc', 'cusd', 'pusdt', 'pusdc'];
  const SHIELD_TO = { eth: 'teth', usdt: 'pusdt', usdc: 'pusdc' };
  const tk = (k) => `<img class="tk" src="../assets/tokens/${A[k].mk}.svg" alt="">`;
  const tick = (k) => A[k].t + (A[k].sub ? ' ' + A[k].sub : '');
  const FARMS = [
    { pair: ['tac', 'teth'], name: 'TAC / tETH', share: 50 },
    { pair: ['teth', 'cusd'], name: 'tETH / cUSD', share: 30 },
    { pair: ['teth', 'cbtc'], name: 'tETH / cBTC', share: 20 },
  ];

  /* ---------------- state ---------------- */
  const S = {
    id: ss.get('tacit-id'),
    show: ss.get('tacit-show') === '1',
    mode: 'shield',
    sub: 'bridge',
    open: null,
    sending: false,
    f: {
      shield: { from: 'eth', amt: '' },
      swap: { from: 'teth', to: 'tac', amt: '', blind: false },
      send: { asset: 'teth', amt: '', to: '', stealth: true },
      earn: { farm: 0, amt: '' },
      bridge: { dir: 'b2e', asset: 'tac', amt: '' },
      borrow: { step: 'borrow', coll: '', amt: '' },
      withdraw: { asset: 'teth', amt: '', to: '' },
    },
    session: [],
  };
  const key = () => (S.mode === 'more' ? S.sub : S.mode);
  const F = () => S.f[key()];

  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
  const clean = (v) => { v = v.replace(/,/g, '.').replace(/[^0-9.]/g, ''); const i = v.indexOf('.'); return i < 0 ? v : v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, ''); };
  const fmt = (n, max = 6) => n.toLocaleString('en-US', { maximumFractionDigits: max });
  const addr = (s) => `<span class="addr" title="${esc(s)}"><span>${esc(s.slice(0, -6))}</span><span>${esc(s.slice(-6))}</span></span>`;
  const okRecipient = (s) => /^tacit1[02-9ac-hj-np-z]{20,}$/i.test(s) || /^[a-z0-9-]+\.wei$/i.test(s) || /^0x[0-9a-fA-F]{40}$/.test(s);
  const okAddress = (s) => /^0x[0-9a-fA-F]{40}$/.test(s);

  /* ---------------- field templates ---------------- */
  const pickBtn = (field, k, fixed) => fixed
    ? `<span class="asset-btn fixed">${tk(k)}<span>${A[k].t}${A[k].sub ? ` <small>${A[k].sub}</small>` : ''}</span></span>`
    : `<button type="button" class="asset-btn" data-pick="${field}" aria-haspopup="listbox" aria-expanded="${S.open === field}" aria-label="Choose asset, now ${esc(tick(k))}">${tk(k)}<span>${A[k].t}${A[k].sub ? ` <small>${A[k].sub}</small>` : ''}</span></button>`;

  const pickList = (field, list, cur) => S.open !== field ? '' :
    `<div class="pick" role="listbox" aria-label="Assets">${list.map((k) => `<button type="button" role="option" data-choose="${field}:${k}" aria-selected="${k === cur}">${tk(k)}<span><b>${esc(tick(k))}</b><small>${esc(A[k].d)}</small></span></button>`).join('')}</div>`;

  const amountBox = (label, field, k, list, opt = {}) => `
    <div class="fb${opt.bad ? ' bad' : ''}">
      <div class="fb-top"><label for="amt-${field}">${label}</label><span class="fb-note">${opt.note || ''}</span></div>
      <div class="fb-row">
        <input class="amt-in" id="amt-${field}" data-k="${opt.k || 'amt'}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(opt.value ?? F()[opt.k || 'amt'])}">
        ${pickBtn(field, k, !list)}
      </div>
      ${list ? pickList(field, list, k) : ''}
      ${opt.err ? `<p class="fld-err">${opt.err}</p>` : ''}
    </div>`;

  const textBox = (label, k, ph, err) => `
    <div class="fb${err ? ' bad' : ''}">
      <div class="fb-top"><label for="txt-${k}">${label}</label></div>
      <div class="fb-row"><input class="txt-in" id="txt-${k}" data-k="${k}" autocomplete="off" spellcheck="false" placeholder="${ph}" value="${esc(F()[k])}"></div>
      ${err ? `<p class="fld-err">${err}</p>` : ''}
    </div>`;

  const toggle = (k, title, note) => `
    <label class="tog"><span>${title}<small>${note}</small></span><input type="checkbox" data-k="${k}"${F()[k] ? ' checked' : ''}><i class="tr" aria-hidden="true"></i></label>`;

  const wallet = () => (S.id ? 'Wallet balance loads from Ethereum' : '');
  const sealOrAmt = (amt, k) => (num(amt) > 0 ? `${fmt(num(amt))} ${esc(A[k].t)}` : 'Not set');

  /* ---------------- modes ---------------- */
  const M = {
    shield: {
      label: () => `Shield ${A[F().from].t}`,
      render() {
        const f = F(); const to = SHIELD_TO[f.from];
        return amountBox('From your wallet', 'from', f.from, ['eth', 'usdt', 'usdc'], { note: wallet() }) + `
        <div class="fb">
          <div class="fb-top"><span>You receive, private</span><span class="fb-note">One for one</span></div>
          <div class="fb-row"><p class="out-v amt" data-out>${num(f.amt) > 0 ? fmt(num(f.amt)) : '0'}</p>${pickBtn('to', to, true)}</div>
        </div>
        <p class="card-note">Into the confidential pool on Ethereum. The deposit is public at the pool boundary, then the amount is sealed.</p>`;
      },
      rows() {
        const f = F();
        return [['Asset', `${A[f.from].t} into ${tick(SHIELD_TO[f.from])}`], ['Amount', sealOrAmt(f.amt, f.from)], ['Destination', S.id ? 'Your private balance' : 'Your private balance, once signed in'], ['Fee', 'Ethereum gas, from your wallet']];
      },
      ready() { return num(F().amt) > 0 ? null : 'Enter an amount'; },
      what() { const f = F(); return `Shield ${fmt(num(f.amt))} ${A[f.from].t} into ${tick(SHIELD_TO[f.from])}`; },
      priv: 'The deposit is public at the pool boundary. From then on the amount is sealed.',
      route: 'Wallet into the confidential pool',
    },
    swap: {
      label: () => `Swap ${A[F().from].t} for ${A[F().to].t}`,
      render() {
        const f = F();
        return amountBox('You pay', 'from', f.from, PRIVATE, { note: S.id ? 'From your private notes' : '' }) + `
        <div class="swap-gap"><button type="button" class="swap-flip" data-flip aria-label="Switch the two assets" title="Switch"><svg class="ic" aria-hidden="true"><use href="#i-switch"/></svg></button></div>
        <div class="fb">
          <div class="fb-top"><span>You receive</span></div>
          <div class="fb-row"><p class="out-v">Quoted by the pool when you review</p>${pickBtn('to', f.to)}</div>
          ${pickList('to', PRIVATE.filter((k) => k !== f.from), f.to)}
        </div>
        ${toggle('blind', 'Prover-blind batch', 'Hides the trade size from the prover too, cleared at one uniform price')}`;
      },
      rows() {
        const f = F();
        return [['Asset', `${tick(f.from)} for ${tick(f.to)}`], ['Amount', sealOrAmt(f.amt, f.from)], ['Route', f.blind ? 'Uniform-price batch, inside the pool' : 'Inside the confidential pool'], ['Destination', 'Your private balance'], ['Fee', 'Relayer fee, paid inside the proof']];
      },
      ready() { return num(F().amt) > 0 ? null : 'Enter an amount'; },
      what() { const f = F(); return `Swap ${fmt(num(f.amt))} ${tick(f.from)} for ${tick(f.to)}`; },
      get priv() { return S.f.swap.blind ? 'Amounts stay sealed, even from the prover. Reserves and their changes are public.' : 'Amounts stay sealed. Pool reserves and their changes are public.'; },
      route: 'Confidential AMM on Ethereum',
    },
    send: {
      label: () => `Send ${A[F().asset].t}`,
      render() {
        const f = F(); const bad = f.to && !okRecipient(f.to.trim());
        return textBox('To', 'to', 'tacit1…, name.wei or 0x…', bad ? 'This is not a tacit1 ID, a .wei name or an address.' : '') +
          amountBox('Amount', 'asset', f.asset, PRIVATE) +
          toggle('stealth', 'Stealth', 'A one-time key, refundable if unclaimed');
      },
      rows() {
        const f = F(); const to = f.to.trim();
        return [['Asset', tick(f.asset)], ['Amount', sealOrAmt(f.amt, f.asset)], ['Destination', to && okRecipient(to) ? { html: addr(to) } : 'Not set'], ['Fee', 'Relayer fee, paid inside the proof']];
      },
      ready() { const f = F(); const to = f.to.trim(); if (!to) return 'Enter a recipient'; if (!okRecipient(to)) return 'Check the recipient'; return num(f.amt) > 0 ? null : 'Enter an amount'; },
      what() { const f = F(); return `Send ${fmt(num(f.amt))} ${tick(f.asset)}${f.stealth ? ' by stealth' : ''}`; },
      get priv() { return S.f.send.stealth ? 'The amount is sealed. The recipient gets a one-time key; you can take it back if it is never claimed.' : 'The amount is sealed. Only the recipient can read it.'; },
      route: 'Inside the confidential pool',
    },
    earn: {
      label: () => `Earn on ${FARMS[F().farm].name}`,
      render() {
        const f = F();
        return `<div class="farms" role="group" aria-label="Farms">${FARMS.map((x, i) => `
          <button type="button" class="farm" data-farm="${i}" aria-pressed="${i === f.farm}">
            <span class="pair">${tk(x.pair[0])}${tk(x.pair[1])}</span>
            <span><b>${x.name}</b><small>${x.share}% of the farm's rewards</small></span>
            <span class="rate">Rates load<br>from the pool</span>
          </button>`).join('')}</div>` +
          amountBox('Add from tETH', 'z', 'teth', null, { note: 'Added to the pair and bonded in one step' }) + `
          <p class="card-note">Rewards in wTAC, paid every second. No lock: unbond any time. Epoch one pays 99,700 TAC over 90 days from 20 September 2026.</p>`;
      },
      rows() {
        const f = F();
        return [['Farm', FARMS[f.farm].name], ['Amount', sealOrAmt(f.amt, 'teth')], ['Destination', 'Bonded in the farm, under your key'], ['Rewards', 'wTAC, every second'], ['Fee', 'Relayer fee, paid inside the proof']];
      },
      ready() { return num(F().amt) > 0 ? null : 'Enter an amount'; },
      what() { const f = F(); return `Add ${fmt(num(f.amt))} tETH to ${FARMS[f.farm].name} and bond it`; },
      priv: 'Your position is a sealed receipt. Only its owner key signs a harvest or an unbond.',
      route: 'Zap into the pair, then bond',
    },
    bridge: {
      label: () => `Bridge ${A[F().asset].t}`,
      render() {
        const f = F(); const b2e = f.dir === 'b2e';
        const time = f.asset === 'tac'
          ? (b2e ? 'A bridge burn on Bitcoin, paying only BTC. A few hours, at most a day.' : 'From private TAC to your Bitcoin address. A few hours, at most a day.')
          : 'Moved by proof. The same note, both chains.';
        return `<div class="seg" role="group" aria-label="Direction">
            <button type="button" data-dir="b2e" aria-pressed="${b2e}">Bitcoin to Ethereum</button>
            <button type="button" data-dir="e2b" aria-pressed="${!b2e}">Ethereum to Bitcoin</button>
          </div>` +
          amountBox('Amount', 'asset', f.asset, ['tac', 'teth', 'cbtc', 'cusd']) +
          `<p class="card-note">${time} <a href="#/bridge">All routes</a></p>`;
      },
      rows() {
        const f = F(); const b2e = f.dir === 'b2e';
        return [['Asset', tick(f.asset)], ['Amount', sealOrAmt(f.amt, f.asset)], ['Destination', b2e ? 'The confidential pool, under your tacit1 ID' : 'Your Bitcoin address'], ['Fee', b2e ? 'BTC on Bitcoin; the relayer takes its fee from the note' : 'Relayer fee, paid inside the proof']];
      },
      ready() { return num(F().amt) > 0 ? null : 'Enter an amount'; },
      what() { const f = F(); return `Bridge ${fmt(num(f.amt))} ${tick(f.asset)} ${f.dir === 'b2e' ? 'from Bitcoin to Ethereum' : 'from Ethereum to Bitcoin'}`; },
      priv: 'No multisig, federation or attestor set signs this. A proof carries it across.',
      get route() { return S.f.bridge.dir === 'b2e' ? 'Bitcoin, header relay, proof, pool' : 'Pool, light-client proof, Bitcoin'; },
    },
    borrow: {
      label: () => (F().step === 'lock' ? 'Lock BTC' : 'Borrow cUSD'),
      render() {
        const f = F(); const lock = f.step === 'lock';
        return `<div class="seg" role="group" aria-label="Step">
            <button type="button" data-step="lock" aria-pressed="${lock}">Lock BTC</button>
            <button type="button" data-step="borrow" aria-pressed="${!lock}">Borrow cUSD</button>
          </div>` + (lock
          ? amountBox('BTC to lock at your own address', 'lockbtc', 'btc', null, {}) +
            `<p class="card-note">The lock stays at your Bitcoin address, under your key. It mints cBTC once its wstETH escrow clears at 1.5x.</p>`
          : amountBox('Collateral', 'coll', 'cbtc', null, { k: 'coll', value: f.coll }) +
            amountBox('Borrow', 'debt', 'cusd', null, {}) +
            `<p class="card-note">150% to mint, liquidation at 130%. The ratio uses the engine's price feed when you review. <a href="#/borrow">Check a position</a></p>`);
      },
      rows() {
        const f = F();
        if (f.step === 'lock') return [['Asset', 'BTC, locked for cBTC'], ['Amount', sealOrAmt(f.amt, 'btc')], ['Destination', 'A lock at your own Bitcoin address'], ['Fee', 'Bitcoin network fee, plus 1.5x wstETH escrow']];
        return [['Collateral', sealOrAmt(f.coll, 'cbtc')], ['Borrow', sealOrAmt(f.amt, 'cusd')], ['Destination', 'Your private balance'], ['Fee', 'Relayer fee, paid inside the proof']];
      },
      ready() { const f = F(); if (f.step === 'lock') return num(f.amt) > 0 ? null : 'Enter an amount'; if (!(num(f.coll) > 0)) return 'Enter collateral'; return num(f.amt) > 0 ? null : 'Enter an amount'; },
      what() { const f = F(); return f.step === 'lock' ? `Lock ${fmt(num(f.amt))} BTC at your own address` : `Borrow ${fmt(num(f.amt))} cUSD against ${fmt(num(f.coll))} cBTC`; },
      get priv() { return S.f.borrow.step === 'lock' ? 'The lock is a Bitcoin output under your key. No custodian holds it.' : 'Position amounts are public. The owner stays unlinkable.'; },
      get route() { return S.f.borrow.step === 'lock' ? 'Bitcoin lock, then cBTC in the pool' : 'CollateralEngine, through the pool'; },
    },
    withdraw: {
      label: () => `Withdraw ${A[F().asset].t}`,
      render() {
        const f = F(); const bad = f.to && !okAddress(f.to.trim());
        return amountBox('Amount', 'asset', f.asset, PRIVATE) +
          textBox('To any address', 'to', '0x…', bad ? 'Enter an Ethereum address: 0x and 40 characters.' : '') +
          `<p class="card-note">Exit fee 0.30%. Holding TAC lowers it to 0.25%, 0.20% or 0.15% at 100, 1,000 or 10,000 TAC. The relay's cost floor still applies.</p>`;
      },
      rows() {
        const f = F(); const to = f.to.trim(); const n = num(f.amt);
        return [['Asset', `${tick(f.asset)} out to ${A[f.asset].t}`], ['Amount', sealOrAmt(f.amt, f.asset)], ['Destination', to && okAddress(to) ? { html: addr(to) } : 'Not set'], ['Fee', n > 0 ? `0.30%, ${fmt(n * 0.003)} ${A[f.asset].t}` : '0.30% exit fee']];
      },
      ready() { const f = F(); const to = f.to.trim(); if (!(num(f.amt) > 0)) return 'Enter an amount'; if (!to) return 'Enter an address'; return okAddress(to) ? null : 'Check the address'; },
      what() { const f = F(); return `Withdraw ${fmt(num(f.amt))} ${tick(f.asset)} to an address`; },
      priv: 'Withdrawals are public at the pool boundary: the amount and the address show on Ethereum.',
      route: 'Pool exit, relayed',
    },
  };

  /* ---------------- card ---------------- */
  const card = $('#card');
  const body = $('#card-body');
  const go = $('#go');
  const tabs = $$('#tabs [data-mode]');
  const subs = $$('#subtabs [data-sub]');

  function moveInd() {
    const sel = tabs.find((b) => b.dataset.mode === S.mode);
    const ind = $('.tab-ind');
    if (!sel || !ind) return;
    ind.style.width = sel.offsetWidth + 'px';
    ind.style.transform = `translateX(${sel.offsetLeft - 4}px)`;
  }

  function renderCard(focusSel) {
    tabs.forEach((b) => { const on = b.dataset.mode === S.mode; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $('#subtabs').hidden = S.mode !== 'more';
    subs.forEach((b) => { const on = b.dataset.sub === S.sub; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    body.innerHTML = M[key()].render();
    moveInd();
    renderDoes();
    if (focusSel) { const el = $(focusSel, body); if (el) el.focus(); }
  }

  function renderDoes() {
    const m = M[key()];
    $('#does-rows').innerHTML = m.rows().map(([k, v]) => {
      const unset = v === 'Not set';
      return `<div><dt>${k}</dt><dd${unset ? ' class="unset"' : ''}>${typeof v === 'object' ? v.html : esc(v)}</dd></div>`;
    }).join('');
    renderGo();
  }

  function renderGo() {
    if (S.sending) { go.hidden = true; return; }
    go.hidden = false;
    if (!S.id) { go.disabled = false; go.textContent = 'Sign in'; go.dataset.act = 'signin'; return; }
    const why = M[key()].ready();
    go.disabled = !!why;
    go.textContent = why || 'Review';
    go.dataset.act = why ? '' : 'review';
  }

  function setMode(m, focus) {
    S.mode = m; S.open = null;
    $('#refused').hidden = true;
    renderCard();
    if (focus) tabs.find((b) => b.dataset.mode === m)?.focus();
  }

  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b && !S.sending) setMode(b.dataset.mode); });
  $('#subtabs').addEventListener('click', (e) => { const b = e.target.closest('[data-sub]'); if (b && !S.sending) { S.sub = b.dataset.sub; S.open = null; renderCard(); } });
  function rove(list, attr, e, set) {
    const i = list.findIndex((b) => b === document.activeElement);
    if (i < 0) return;
    let j = i;
    if (e.key === 'ArrowRight') j = (i + 1) % list.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + list.length) % list.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = list.length - 1;
    else return;
    e.preventDefault();
    set(list[j].dataset[attr]);
    list[j].focus();
  }
  $('#tabs').addEventListener('keydown', (e) => rove(tabs, 'mode', e, (m) => setMode(m)));
  $('#subtabs').addEventListener('keydown', (e) => rove(subs, 'sub', e, (s) => { S.sub = s; S.open = null; renderCard(); }));
  addEventListener('resize', moveInd);

  body.addEventListener('input', (e) => {
    const el = e.target.closest('[data-k]');
    if (!el) return;
    const f = F(); const k = el.dataset.k;
    if (el.type === 'checkbox') { f[k] = el.checked; renderDoes(); return; }
    if (el.classList.contains('amt-in')) {
      const c = clean(el.value);
      if (c !== el.value) { const p = el.selectionStart - (el.value.length - c.length); el.value = c; try { el.setSelectionRange(p, p); } catch (_) {} }
      f[k] = c;
      const out = $('[data-out]', body);
      if (out) out.textContent = num(c) > 0 ? fmt(num(c)) : '0';
    } else { f[k] = el.value; if (el.classList.contains('txt-in')) markField(el, false); }
    $('#refused').hidden = true;
    renderDoes();
  });
  const errMsg = () => (key() === 'withdraw' ? 'Enter an Ethereum address: 0x and 40 characters.' : 'This is not a tacit1 ID, a .wei name or an address.');
  const isOk = (v) => (key() === 'withdraw' ? okAddress(v) : okRecipient(v));
  function markField(el, show) {
    const fb = el.closest('.fb'); const v = el.value.trim();
    const bad = !!v && !isOk(v);
    if (!bad || show) {
      fb.classList.toggle('bad', bad);
      fb.querySelector('.fld-err')?.remove();
      if (bad) fb.insertAdjacentHTML('beforeend', `<p class="fld-err">${errMsg()}</p>`);
    }
  }
  // the error line appears when the field is left, and clears as soon as the value is right
  body.addEventListener('change', (e) => { const el = e.target.closest('.txt-in'); if (el) markField(el, true); });
  body.addEventListener('click', (e) => {
    const t = e.target;
    const pk = t.closest('[data-pick]');
    if (pk) { S.open = S.open === pk.dataset.pick ? null : pk.dataset.pick; renderCard(S.open ? '.pick [aria-selected="true"], .pick button' : `[data-pick="${pk.dataset.pick}"]`); return; }
    const ch = t.closest('[data-choose]');
    if (ch) {
      const [field, k] = ch.dataset.choose.split(':');
      const f = F();
      if (key() === 'swap' && field === 'from' && k === f.to) f.to = f.from;
      f[field] = k; S.open = null;
      renderCard(`[data-pick="${field}"]`);
      return;
    }
    if (t.closest('[data-flip]')) { const f = F(); [f.from, f.to] = [f.to, f.from]; renderCard('[data-flip]'); return; }
    const fm = t.closest('[data-farm]');
    if (fm) { F().farm = +fm.dataset.farm; renderCard(`[data-farm="${fm.dataset.farm}"]`); return; }
    const dr = t.closest('[data-dir]');
    if (dr) { F().dir = dr.dataset.dir; renderCard(`[data-dir="${dr.dataset.dir}"]`); return; }
    const st = t.closest('[data-step]');
    if (st) { F().step = st.dataset.step; renderCard(`[data-step="${st.dataset.step}"]`); }
  });
  body.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.open) { const f = S.open; S.open = null; renderCard(`[data-pick="${f}"]`); }
    if (S.open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const opts = $$('.pick button', body); const i = opts.indexOf(document.activeElement);
      if (i >= 0) { e.preventDefault(); opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length].focus(); }
    }
    if (e.key === 'Enter' && e.target.matches('.amt-in, .txt-in') && !go.disabled) { e.preventDefault(); go.click(); }
  });
  document.addEventListener('click', (e) => { if (S.open && !e.target.closest('.pick, [data-pick]')) { S.open = null; renderCard(); } });

  go.addEventListener('click', () => {
    if (go.dataset.act === 'signin') openWallet();
    else if (go.dataset.act === 'review') openReview();
  });

  /* ---------------- review and status ---------------- */
  const review = $('#review');
  let signTimer = 0;
  function openReview() {
    const m = M[key()];
    $('#r-what').textContent = m.what();
    const rows = m.rows().concat([['Route', m.route], ['Proof', 'Built by the relay, checked on Ethereum']]);
    $('#r-rows').innerHTML = rows.filter((r, i, a) => a.findIndex((x) => x[0] === r[0]) === i)
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${typeof v === 'object' ? v.html : esc(v)}</dd></div>`).join('');
    $('#r-priv').innerHTML = `<span class="seal" aria-hidden="true"></span><span>${esc(m.priv)}</span>`;
    $('#r-body').hidden = false; $('#r-wait').hidden = true;
    review.showModal();
  }
  review.addEventListener('click', (e) => {
    if (e.target === review || e.target.closest('[data-close]')) { clearTimeout(signTimer); review.close(); return; }
    if (e.target.closest('[data-refuse]')) {
      $('#r-body').hidden = true; $('#r-wait').hidden = false;
      signTimer = setTimeout(() => { review.close(); refused(); }, 700);
      return;
    }
    if (e.target.closest('[data-sign]')) {
      $('#r-body').hidden = true; $('#r-wait').hidden = false;
      signTimer = setTimeout(() => { review.close(); send(); }, 1100);
    }
  });
  review.addEventListener('close', () => clearTimeout(signTimer));

  function refused() {
    $('#refused').hidden = false;
    renderGo();
    $('[data-retry]').focus();
  }
  $('#refused').addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) { $('#refused').hidden = true; openReview(); } });

  let timers = [];
  function send() {
    const m = M[key()]; const k = key(); const f = F();
    const asset = k === 'shield' ? f.from : k === 'swap' ? f.from : k === 'earn' ? 'teth' : k === 'borrow' ? (f.step === 'lock' ? 'btc' : 'cusd') : f.asset;
    const entry = { label: m.label(), amt: f.amt, asset, st: 'Submitted', t: new Date() };
    S.session.unshift(entry);
    S.sending = true;
    card.classList.add('sending');
    $('#refused').hidden = true;
    const status = $('#status');
    status.hidden = false;
    $('#next').hidden = true;
    if (!$('.status-bar', status)) status.insertAdjacentHTML('afterbegin', '<div class="status-bar" aria-hidden="true"><i></i><i></i><i class="last"></i></div>');
    const steps = $$('#steps li'); const segs = $$('.status-bar i', status);
    const setStep = (i) => {
      steps.forEach((li, j) => { li.classList.toggle('done', j < i || (i === 2 && j === 2)); li.classList.toggle('now', j === i && i < 2); });
      segs.forEach((s, j) => s.classList.toggle('on', j <= i));
      entry.st = ['Submitted', 'In flight', 'Confirmed'][i];
      renderSession();
      if (i === 2) { $('#next').hidden = false; toast('Confirmed. The amount stays sealed.'); }
    };
    renderGo();
    timers.forEach(clearTimeout);
    setStep(0);
    timers = [setTimeout(() => setStep(1), 1700), setTimeout(() => setStep(2), 4200)];
    $('[data-back]', status).focus({ preventScroll: true });
  }
  function resetCard(clear) {
    timers.forEach(clearTimeout);
    S.sending = false;
    card.classList.remove('sending');
    $('#status').hidden = true;
    $$('#steps li').forEach((li) => li.classList.remove('done', 'now'));
    $$('.status-bar i').forEach((s) => s.classList.remove('on'));
    if (clear) { const f = F(); f.amt = ''; if ('coll' in f) f.coll = ''; }
    renderCard();
  }
  $('#status').addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) resetCard(false);
    if (e.target.closest('[data-again]')) { resetCard(true); $('.amt-in', body)?.focus(); }
  });

  /* ---------------- session ---------------- */
  function renderSession() {
    const html = S.session.length ? S.session.map((x) => {
      const amount = S.show && num(x.amt) > 0 ? `${fmt(num(x.amt))} ${esc(A[x.asset].t)}` : '<span class="seal" style="--w:5ch" aria-label="Amount sealed"></span>';
      const cls = x.st === 'Confirmed' ? ' done' : '';
      return `<li><b>${esc(x.label)}</b><span class="sess-st${cls}">${x.st}</span><small>${amount}, ${x.t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></li>`;
    }).join('') : null;
    $('#sess').innerHTML = html || '<li class="sess-empty">Nothing sent in this session yet.</li>';
    $('#pf-sess').innerHTML = html || '<li class="sess-empty">Nothing in this session yet.</li>';
  }

  /* ---------------- wallet ---------------- */
  const wsheet = $('#wallet');
  let wTimer = 0;
  const WAIT = {
    'Ethereum wallet': ['Waiting for your wallet', 'Sign the Tacit identity message in your wallet.'],
    'Bitcoin wallet': ['Waiting for your wallet', 'Sign the Tacit identity message with your Bitcoin wallet.'],
    Passkey: ['Waiting for your passkey', 'Confirm with your face, fingerprint or device PIN.'],
    'Saved key': ['Opening your saved key', 'Unlocking the key kept in this browser.'],
    'New wallet': ['Making your key', 'Back it up next: it is the whole account.'],
  };
  function openWallet() {
    $('#w-pick').hidden = false; $('#w-wait').hidden = true;
    wsheet.showModal();
  }
  function newId() {
    const cs = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
    const r = new Uint8Array(38); crypto.getRandomValues(r);
    return 'tacit1' + [...r].map((b) => cs[b & 31]).join('');
  }
  function waitThen(title, line, how) {
    $('#w-pick').hidden = true; $('#w-wait').hidden = false;
    $('#w-wait-h').textContent = title; $('#w-wait-p').textContent = line;
    $('#w-wait [data-w-cancel]').hidden = false;
    $('.w-paste', wsheet)?.remove();
    clearTimeout(wTimer);
    wTimer = setTimeout(() => {
      S.id = newId(); ss.set('tacit-id', S.id);
      wsheet.close();
      renderAuth(); renderCard(); renderPortfolio();
      toast(`Signed in with ${({ 'Ethereum wallet': 'your Ethereum wallet', 'Bitcoin wallet': 'your Bitcoin wallet', Passkey: 'a passkey', 'Saved key': 'your saved key', 'Paste a key': 'a pasted key', 'New wallet': 'a new wallet' })[how]}`);
    }, 1300);
  }
  wsheet.addEventListener('click', (e) => {
    if (e.target === wsheet || e.target.closest('[data-close]')) { clearTimeout(wTimer); wsheet.close(); return; }
    if (e.target.closest('[data-w-cancel]')) { clearTimeout(wTimer); $('#w-pick').hidden = false; $('#w-wait').hidden = true; $('.w-paste', wsheet)?.remove(); return; }
    const b = e.target.closest('[data-w]');
    if (!b) return;
    const how = b.dataset.w;
    if (how === 'Paste a key') {
      $('#w-pick').hidden = true; $('#w-wait').hidden = false;
      $('#w-wait-h').textContent = 'Paste a key';
      $('#w-wait-p').textContent = 'The key you exported from a Tacit app. It stays in this browser.';
      $('#w-wait [data-w-cancel]').hidden = true;
      $('.w-paste', wsheet)?.remove();
      $('#w-wait').insertAdjacentHTML('beforeend', `<div class="w-paste"><textarea aria-label="Your key" spellcheck="false" placeholder="Your exported key"></textarea><button type="button" class="btn btn-ink" data-import>Import</button><button type="button" class="link" data-w-cancel>Back</button></div>`);
      $('.w-paste textarea', wsheet).focus();
      return;
    }
    waitThen(...WAIT[how], how);
  });
  wsheet.addEventListener('click', (e) => {
    if (!e.target.closest('[data-import]')) return;
    const ta = $('.w-paste textarea', wsheet);
    if (!ta.value.trim()) { ta.focus(); ta.style.borderColor = 'var(--err)'; return; }
    waitThen('Opening your key', 'Deriving your tacit1 ID.', 'Paste a key');
  });
  wsheet.addEventListener('close', () => clearTimeout(wTimer));

  /* ---------------- auth, account menu ---------------- */
  const idBtn = $('#id-btn'); const acct = $('#acct-menu');
  function renderAuth() {
    const on = !!S.id;
    $('#signin-btn').hidden = on;
    idBtn.hidden = !on;
    if (on) {
      const [a, b] = $$('#id-addr span');
      a.textContent = S.id.slice(0, -6); b.textContent = S.id.slice(-6);
      idBtn.title = S.id;
      $('#acct-id').textContent = S.id;
      $('#receive-id').textContent = S.id;
    }
    $('#rw-mine').textContent = on ? 'Read from the points distributor' : 'Sign in to see them';
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-signin]')) { openWallet(); return; }
    if (e.target.closest('#id-btn')) { const open = acct.hidden; closeMenus(); if (open) placeAcct(); acct.hidden = !open; idBtn.setAttribute('aria-expanded', open); return; }
    if (e.target.closest('#more-btn')) { const mm = $('#more-menu'); const open = mm.hidden; closeMenus(); if (open) placeMore(); mm.hidden = !open; $('#more-btn').setAttribute('aria-expanded', open); return; }
    if (e.target.closest('[data-copy-id]')) { if (S.id) { navigator.clipboard?.writeText(S.id); toast('ID copied'); } closeMenus(); return; }
    if (e.target.closest('[data-toggle-show]')) { S.show = !S.show; ss.set('tacit-show', S.show ? '1' : null); renderShow(); closeMenus(); return; }
    if (e.target.closest('[data-signout]')) { S.id = null; S.show = false; ss.set('tacit-id', null); ss.set('tacit-show', null); closeMenus(); renderAuth(); renderShow(); renderCard(); toast('Signed out. Nothing is kept on this device.'); return; }
    if (e.target.closest('[data-receive]')) { if (!S.id) { openWallet(); return; } $('#receive').hidden = false; return; }
    if (e.target.closest('[data-receive-close]')) { $('#receive').hidden = true; return; }
    if (e.target.closest('[data-open-phone-more]')) { $('#phone-more').showModal(); return; }
    if (!e.target.closest('.menu')) closeMenus();
  });
  $('#phone-more').addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target.closest('[data-close]') || e.target.closest('a')) e.currentTarget.close(); });
  function placeMore() {
    const mm = $('#more-menu'); const r = $('#more-btn').getBoundingClientRect(); const bar = $('.bar').getBoundingClientRect();
    const w = Math.min(760, innerWidth - 32);
    mm.style.left = Math.max(16, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 16)) - bar.left + 'px';
  }
  function placeAcct() {
    const r = idBtn.getBoundingClientRect(); const bar = $('.bar').getBoundingClientRect();
    acct.style.right = Math.max(12, bar.right - r.right) + 'px';
  }
  function closeMenus() {
    acct.hidden = true; idBtn.setAttribute('aria-expanded', 'false');
    $('#more-menu').hidden = true; $('#more-btn').setAttribute('aria-expanded', 'false');
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

  /* ---------------- amounts shown or sealed ---------------- */
  function renderShow() {
    $$('[data-show-label]').forEach((el) => { el.textContent = S.show ? 'Hide amounts' : 'Show amounts'; });
    $$('[data-toggle-show] use').forEach((u) => u.setAttribute('href', S.show ? '#i-eye-off' : '#i-eye'));
    $$('.eye').forEach((b) => b.setAttribute('aria-pressed', S.show));
    renderPortfolio(); renderSession();
  }
  function renderPortfolio() {
    const on = !!S.id;
    const total = $('#pf-total');
    total.innerHTML = on && S.show ? '$0.00' : '<span class="seal live" style="--w:6.5ch" aria-label="Total balance sealed"></span>';
    $('#pf-sub').textContent = !on
      ? 'Sign in to see your notes. Every balance recovers from your key and the chain.'
      : S.show ? 'No notes yet under this ID.' : 'Sealed on this screen. Show amounts to read them.';
    $('#pf-empty').hidden = !on;
    $$('#holdings tbody tr').forEach((tr) => {
      const a = $('[data-amt]', tr); const v = $('[data-val]', tr);
      if (on) { a.innerHTML = '<span class="none">None yet</span>'; v.innerHTML = '<span class="none">None yet</span>'; }
      else { a.innerHTML = '<span class="seal" aria-label="Sealed"></span>'; v.innerHTML = '<span class="seal" style="--w:5ch" aria-label="Sealed"></span>'; }
    });
    if (!on) $('#receive').hidden = true;
  }

  /* ---------------- theme ---------------- */
  const themeBtn = $('#theme-btn');
  function renderTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    $('use', themeBtn).setAttribute('href', dark ? '#i-sun' : '#i-moon');
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    $('meta[name="theme-color"]').setAttribute('content', dark ? '#0A0C10' : '#F2F3F5');
  }
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tacit-theme', next); } catch (e) {}
    document.dispatchEvent(new CustomEvent('tacit:theme'));
    renderTheme();
  });

  /* ---------------- other pages ---------------- */
  $('#pay-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const to = e.target.to.value.trim();
    location.hash = '#/trade?card=send' + (to ? '&to=' + encodeURIComponent(to) : '');
  });

  const cIn = ['#c-coll', '#c-price', '#c-debt'].map((s) => $(s));
  function calc() {
    cIn.forEach((el) => { const c = clean(el.value); if (c !== el.value) el.value = c; });
    const [coll, price, debt] = cIn.map((el) => num(el.value));
    const out = $('#c-ratio'), fill = $('#c-fill'), st = $('#c-state'), mx = $('#c-max');
    fill.className = '';
    if (!(coll > 0 && price > 0 && debt > 0)) {
      out.textContent = 'Enter all three figures'; out.classList.add('dim'); fill.style.width = '0';
      st.textContent = 'Liquidation at 130%. A new loan needs 150%.';
      mx.textContent = coll > 0 && price > 0 ? `At 150%, these figures allow up to ${fmt(coll * price / 1.5, 2)} cUSD.` : '';
      return;
    }
    const r = coll * price / debt * 100;
    out.classList.remove('dim');
    out.textContent = `${fmt(r, 1)}%`;
    fill.style.width = Math.max(0, Math.min(100, (r - 100) / 150 * 100)) + '%';
    if (r >= 150) { fill.classList.add('ok'); st.textContent = 'At or above 150%: this can be opened.'; }
    else if (r >= 130) { fill.classList.add('warn'); st.textContent = 'Between 130% and 150%: too low to open, not yet liquidatable.'; }
    else { fill.classList.add('err'); st.textContent = 'Below 130%: a position here could be liquidated.'; }
    mx.textContent = `At 150%, these figures allow up to ${fmt(coll * price / 1.5, 2)} cUSD.`;
  }
  cIn.forEach((el) => el.addEventListener('input', calc));

  function rewardsEnd() {
    const end = Date.UTC(2026, 11, 21, 23, 59, 59);
    const days = Math.ceil((end - Date.now()) / 864e5);
    $('#rw-ends').textContent = days > 1 ? `Ends in ${days} days.` : days === 1 ? 'Ends today, 21 December (UTC).' : 'The program has ended.';
  }

  const PH = {
    assets: ['Assets', 'Every note you hold, on both chains.', 'assets'],
    chain: ['Tacit chain', 'Private TAC payments, each block one proof checked on Ethereum.', 'tac'],
    paypool: ['Pay pool', 'Private ETH on Ethereum, Base and Robinhood Chain.', 'pay'],
    etch: ['Etch', 'Issue an asset on Bitcoin, with hidden or fair-launch supply.', 'etch'],
    shop: ['Shop', 'Buy an address that starts with zeros, for TAC: one you can deploy a contract to on Ethereum.', 'shop'],
    face: ['FACE', 'Buy TAC. The biggest buyer wins the FACE address.', 'face'],
    prove: ['Prove', 'Every block is private transactions, proved on someone’s computer. Prove one and earn TAC.', 'prove'],
    tasks: ['Tasks', 'Small jobs anyone can do from their own wallet, paid in TAC.', 'tasks'],
    praxis: ['Praxis', 'Smart contracts on Bitcoin, without changing Bitcoin.', 'praxis'],
    govern: ['Govern', 'TAC holders vote on proposals. The ops multisig carries out what passes.', 'govern'],
    crowd: ['Crowd', 'Everyone building and backing Tacit.', 'crowd'],
  };

  /* ---------------- router ---------------- */
  const VIEWS = ['trade', 'portfolio', 'tac', 'pay', 'bridge', 'borrow', 'rewards', 'p'];
  let first = true;
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, q = ''] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    let view = parts[0] || 'trade';
    if (!VIEWS.includes(view) || (view === 'p' && !PH[parts[1]])) view = 'trade';
    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== view; });
    const navKey = view === 'p' ? 'more' : view;
    $$('[data-nav]').forEach((a) => {
      if (a.tagName === 'A') { a.toggleAttribute('aria-current', a.dataset.nav === navKey); return; }
      const inPhoneMore = a.closest('.bn') && ['bridge', 'borrow', 'rewards'].includes(view);
      a.classList.toggle('here', view === 'p' || !!inPhoneMore);
    });
    $$('#more-menu a').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#/' + path));
    closeMenus();

    if (view === 'p') {
      const [t, line, p] = PH[parts[1]];
      $('#ph-h').textContent = t; $('#ph-line').textContent = line;
      $('#ph-link').href = `https://tacit.finance/${p}/`;
      document.title = `${t}, Tacit`;
    } else document.title = view === 'trade' ? 'Tacit app' : `${view === 'tac' ? 'TAC' : view[0].toUpperCase() + view.slice(1)}, Tacit`;

    if (view === 'trade') {
      const p = new URLSearchParams(q);
      if (p.toString() && !S.sending) applyDeepLink(p);
      requestAnimationFrame(moveInd);
    }
    if (view === 'rewards') rewardsEnd();
    if (!first) { scrollTo({ top: 0 }); $('#main').focus({ preventScroll: true }); }
    first = false;
  }

  function applyDeepLink(p) {
    const card = p.get('card');
    const inMore = { bridge: 1, borrow: 1, withdraw: 1 };
    if (card && (M[card] || card === 'more')) {
      if (inMore[card]) { S.mode = 'more'; S.sub = card; } else S.mode = card;
    }
    const f = F(); const k = key();
    const from = p.get('from'); const to = p.get('to'); const amt = p.get('amt'); const asset = p.get('asset');
    if (k === 'shield' && from && SHIELD_TO[from]) f.from = from;
    if (k === 'swap') {
      if (from && PRIVATE.includes(from)) f.from = from;
      if (to && PRIVATE.includes(to) && to !== f.from) f.to = to;
    }
    if ((k === 'send' || k === 'withdraw') && to) f.to = to;
    if ((k === 'send' || k === 'withdraw') && asset && PRIVATE.includes(asset)) f.asset = asset;
    if (k === 'bridge') {
      if (p.get('dir') === 'e2b' || p.get('dir') === 'b2e') f.dir = p.get('dir');
      if (asset && ['tac', 'teth', 'cbtc', 'cusd'].includes(asset)) f.asset = asset;
    }
    if (k === 'borrow' && p.get('step') === 'lock') f.step = 'lock';
    if (k === 'borrow' && !p.get('step')) f.step = 'borrow';
    if (amt && num(clean(amt)) > 0) f.amt = clean(amt);
    S.open = null;
    renderCard();
  }

  /* ---------------- toast ---------------- */
  let tTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(tTimer);
    tTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /* ---------------- boot ---------------- */
  renderTheme();
  renderAuth();
  renderShow();
  renderCard();
  addEventListener('hashchange', route);
  route();
  if (document.fonts) document.fonts.ready.then(moveInd);
})();
