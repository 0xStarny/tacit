/* Tacit app shell: one page for the landing and every app page.
   - Router: '#/' or no hash is the landing; '#/<page>/<view>' shows <section class="page" data-page="<page>">
     and inside it the [data-view] whose name matches (or the page's data-default-view).
   - Nav: dropdown menus built from MENU, each with an ASCII drawing of the hovered item.
   - Kit (window.Tacit): assets, session, sign-in, asset picker, review, toast, and the ticket behaviours. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- the map of the app ---------------- */
  const MENU = [
    { key: 'trade', label: 'Trade', href: '#/trade', art: 'defi', items: [
      ['#/trade/swap', 'Swap', 'Any asset, on either chain', 'defi'],
      ['#/trade/shield', 'Shield', 'Make tokens private, or take them out', 'lock'],
      ['#/trade/bridge', 'Bridge', 'Bitcoin and Ethereum, both ways', 'bridge'],
    ] },
    { key: 'pay', label: 'Pay', href: '#/pay', art: 'payments', items: [
      ['#/pay/send', 'Send', 'To an ID, a name or an address', 'payments'],
      ['#/pay/request', 'Request', 'A link or a code to pay you', 'paper'],
      ['#/pay/link', 'Claim link', 'Leave TAC for anyone', 'rewards'],
    ] },
    { key: 'earn', label: 'Earn', href: '#/earn', art: 'farm', items: [
      ['#/earn/stake', 'Stake', 'TAC on the Tacit chain', 'chain'],
      ['#/earn/farm', 'Farm', 'Put ETH in, earn TAC', 'farm'],
      ['#/earn/provide', 'Provide', 'Run bridges and swaps for a fee', 'nodes'],
      ['#/rewards', 'Rewards', 'Your airdrop and points', 'rewards'],
    ] },
    { key: 'borrow', label: 'Borrow', href: '#/borrow', art: 'borrow', items: null },
    { key: 'tac', label: 'TAC', href: '#/tac', art: 'tac', items: null },
    { key: 'more', label: 'More', href: null, art: 'more', groups: [
      ['Use', [['#/vote', 'Vote', 'Proposals for TAC holders', 'govern'], ['#/etch', 'Etch', 'Make a token', 'etch'], ['#/addresses', 'Addresses', 'Zero addresses and FACE', 'shop'], ['#/build', 'Build', 'Prove, tasks, ceremony, crowd', 'prove']]],
      ['Learn', [['#/assets', 'Assets', 'Every Tacit asset', 'assets'], ['docs/', 'Docs', 'How Tacit works', 'paper'], ['brand/', 'Brand', 'Logo, colours, type', 'tac'], ['https://github.com/src-company/tacit', 'Source', 'Open source, MIT', 'build']]],
    ] },
  ];
  /* the live app's addresses, sent to their new place */
  const ALIAS = {
    'defi': '#/trade/swap', 'defi/swap': '#/trade/swap', 'defi/farm': '#/earn/farm', 'defi/stake': '#/earn/stake',
    'tac/price': '#/tac', 'tac/shield': '#/trade/shield?a=tac', 'tac/stake': '#/earn/stake', 'tac/bridge': '#/trade/bridge?a=tac',
    'tac/fast': '#/trade/bridge?a=tac&speed=fast', 'tac/notes': '#/trade/bridge?notes=1', 'tac/vote': '#/vote',
    'payments': '#/pay/send', 'payments/send': '#/pay/send', 'payments/request': '#/pay/request', 'payments/links': '#/pay/link',
    'chains': '#/trade/bridge', 'chains/overview': '#/trade/bridge', 'chains/bridge': '#/trade/bridge', 'chains/btc': '#/trade/swap?from=btc&to=eth',
    'chains/notes': '#/trade/bridge?notes=1', 'chains/fast': '#/trade/bridge?a=tac&speed=fast', 'chains/providers': '#/earn/provide',
    'chain': '#/trade/shield?a=tac', 'pool': '#/pay/send', 'govern': '#/vote', 'shop': '#/addresses/shop', 'face': '#/addresses/face',
    'prove': '#/build/prove', 'tasks': '#/build/tasks', 'praxis': '#/build/ceremony', 'crowd': '#/build/crowd', 'quantum': '#/portfolio?quantum=1', 'menu': '#/trade',
  };

  /* 24x24 line drawings for the menu art, drawn as ASCII (shapes after the app's own glyphs) */
  const G = {
    tac: [['c', 12, 12, 8.5], ['p', 'M8.1 9.3h7.2'], ['p', 'M13 6.1L10 16.3Q10 17.9 13.3 17.2']],
    assets: [['e', 12, 6.5, 7.5, 3], ['p', 'M4.5 6.5v5.5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6.5'], ['p', 'M4.5 12v5.5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V12']],
    pay: [['p', 'M21 3L10.5 13.5'], ['p', 'M21 3l-6.5 18-4-7.5L3 9.5z']],
    borrow: [['p', 'M3 9.5L12 4l9 5.5'], ['p', 'M5.5 10v8M10 10v8M14 10v8M18.5 10v8'], ['p', 'M3 20.5h18']],
    more: [['r', 4, 4, 6.5, 6.5], ['r', 13.5, 4, 6.5, 6.5], ['r', 4, 13.5, 6.5, 6.5], ['r', 13.5, 13.5, 6.5, 6.5]],
    btc: [['c', 7.6, 8, 4.4], ['c', 16.4, 8, 4.4], ['p', 'M5 17.5h14'], ['p', 'M19 21.5H5']],
    chain: [['p', 'M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z'], ['p', 'M9 12l2.2 2.2L15.5 10']],
    bridge: [['p', 'M3 17h18'], ['p', 'M5 17v-3a7 7 0 0 1 14 0v3'], ['p', 'M9 17v-4.5M15 17v-4.5M12 17v-6']],
    farm: [['p', 'M6.5 14.2A4.2 4.2 0 0 1 7.8 6.1a4.6 4.6 0 0 1 8.4 0 4.2 4.2 0 0 1 1.3 8.1'], ['p', 'M6.5 14.2V19a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-4.8'], ['p', 'M6.5 16.8h11']],
    rewards: [['r', 3, 8, 18, 4], ['p', 'M12 8v13'], ['p', 'M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8'], ['p', 'M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5']],
    etch: [['p', 'M4 20l4.2-1 10.6-10.6a2.1 2.1 0 0 0-3-3L5.2 16z'], ['p', 'M13.6 7.4l3 3']],
    shop: [['p', 'M6.5 4h11L21 9l-9 11L3 9z'], ['p', 'M3 9h18'], ['p', 'M9.5 4L8 9l4 11 4-11-1.5-5']],
    face: [['p', 'M6 20V10a6 6 0 0 1 12 0v10l-2-2-2 2-2-2-2 2-2-2z'], ['p', 'M9.5 11.5h1M13.5 11.5h1']],
    portfolio: [['p', 'M3 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11']],
    payments: [['c', 6, 12, 3], ['p', 'M10 12h10'], ['c', 18, 12, 1.5]],
    defi: [['c', 8.5, 12, 5.5], ['c', 15.5, 12, 5.5]],
    chains: [['p', 'M9 12h6'], ['p', 'M7 8a4 4 0 0 0 0 8'], ['p', 'M17 8a4 4 0 0 1 0 8']],
    tasks: [['p', 'M9 11l3 3 8-8'], ['p', 'M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9']],
    trade: [['p', 'M4 17l5-6 4 4 7-8']],
    build: [['p', 'M8 7l-5 5 5 5'], ['p', 'M16 7l5 5-5 5'], ['p', 'M14 4l-4 16']],
    crowd: [['c', 9, 8, 3.5], ['p', 'M3 20v-1a6 6 0 0 1 12 0v1'], ['p', 'M16 4.8a3.5 3.5 0 0 1 0 6.4'], ['p', 'M18 14.2a6 6 0 0 1 3 5.2v.6']],
    nodes: [['c', 12, 5, 2], ['c', 5, 19, 2], ['c', 19, 19, 2], ['p', 'M11 7l-5 10M13 7l5 10M7 19h10']],
    govern: [['p', 'M5 14h14v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z'], ['p', 'M8 14V4.5h8V14'], ['p', 'M10.2 8.7l1.3 1.3 2.4-2.6']],
    praxis: [['c', 8, 15.5, 4.5], ['p', 'M11.2 12.3L20 3.5'], ['p', 'M17 6.5l2.5 2.5'], ['p', 'M14.5 9l2 2']],
    prove: [['r', 7, 7, 10, 10], ['p', 'M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4']],
    paper: [['p', 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z'], ['p', 'M14 3v5h5'], ['p', 'M9 13h6M9 17h4']],
    lock: [['r', 5, 11, 14, 9], ['p', 'M8 11V8a4 4 0 0 1 8 0v3']],
  };
  const LOGO = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><circle class="m-r" cx="16" cy="16" r="13"/><path class="m-t" d="M17.5 7L13 22.5Q13 25 18 24"/><path class="m-t m-bar" d="M10 11L21 11"/></svg>';

  function drawGlyph(canvas, key, accent, size) {
    const shapes = G[key] || G.tac;
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const src = document.createElement('canvas'); src.width = canvas.width; src.height = canvas.height;
    const x = src.getContext('2d');
    const s = Math.min(W, H) / 24 * 0.82 * dpr;
    x.setTransform(s, 0, 0, s, (W * dpr - 24 * s) / 2, (H * dpr - 24 * s) / 2);
    x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.1; x.strokeStyle = '#fff';
    shapes.forEach(([k, a, b, c, d], i) => {
      x.strokeStyle = accent && i === shapes.length - 1 ? '#F7931A' : '#fff';
      x.beginPath();
      if (k === 'p') x.stroke(new Path2D(a));
      else { if (k === 'c') x.arc(a, b, c, 0, Math.PI * 2); else if (k === 'e') x.ellipse(a, b, c, d, 0, 0, Math.PI * 2); else x.rect(a, b, c, d); x.stroke(); }
    });
    if (!window.TacitAscii) { canvas.getContext('2d').drawImage(src, 0, 0); return; }
    const css = getComputedStyle(canvas);
    TacitAscii.post(src, canvas, { W, H, dpr, size: size || 9, base: css.getPropertyValue('--ink-2').trim() || '#A2A9B8', ink: css.getPropertyValue('--ink').trim() || '#ECEEF3', sig: css.getPropertyValue('--signal').trim() || '#F7931A' });
  }

  /* ---------------- assets ---------------- */
  const A = (sym, name, icon, line) => ({ sym, name, icon: 'assets/tokens/' + icon + '.svg', line });
  const ASSETS = {
    tac: A('TAC', 'TAC', 'tac', 'Private money born on Bitcoin'),
    teth: A('tETH', 'tETH', 'teth', 'ETH made private, 1:1'),
    cbtc: A('cBTC', 'cBTC', 'cbtc', 'Private bitcoin, 1:1 with BTC you lock'),
    cusd: A('cUSD', 'cUSD', 'cusd', 'A private dollar borrowed against cBTC'),
    tacd: A('TACD', 'TACD', 'tacd', 'A dollar borrowed against TAC'),
    tace: A('TACE', 'TACE', 'tace', 'Ether borrowed against TAC'),
    btc: A('BTC', 'Bitcoin', 'btc', 'On Bitcoin'),
    eth: A('ETH', 'Ether', 'eth', 'On Ethereum'),
    usdt: A('USDT', 'Tether', 'usdt', 'Dollars'),
    usdc: A('USDC', 'USD Coin', 'usdc', 'Dollars'),
  };
  const icon = (id, size = 24) => `<img class="tk" src="${(ASSETS[id] || ASSETS.tac).icon}" width="${size}" height="${size}" alt="">`;

  /* ---------------- events ---------------- */
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));

  /* ---------------- session (a preview account, nothing is connected) ---------------- */
  const session = { in: false, how: '', id: '' };
  try { const s = JSON.parse(sessionStorage.getItem('tacit-session') || 'null'); if (s && s.in) Object.assign(session, s); } catch (e) {}
  function setSession(on, how) {
    session.in = on; session.how = on ? how : ''; session.id = on ? 'tacit1 preview' : '';
    try { sessionStorage.setItem('tacit-session', JSON.stringify(session)); } catch (e) {}
    document.documentElement.classList.toggle('signed-in', on);
    syncSign(); syncTickets();
    emit('tacit:session', { ...session });
  }

  /* ---------------- dialogs ---------------- */
  let dlg;
  function dialog(title, html, cls = '') {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'dlg';
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
      document.body.append(dlg);
    }
    dlg.className = 'dlg ' + cls;
    dlg.innerHTML = `<div class="dlg-in"><div class="dlg-head"><h2 class="dlg-t">${esc(title)}</h2><button type="button" class="dlg-x" data-close aria-label="Close">Close</button></div><div class="dlg-body">${html}</div></div>`;
    if (!dlg.open) dlg.showModal();
    return dlg;
  }

  const WALLETS = [['MetaMask', 'Ethereum'], ['Rabby', 'Ethereum'], ['Rainbow', 'Ethereum'], ['Trust Wallet', 'Ethereum'], ['Xverse', 'Bitcoin'], ['Leather', 'Bitcoin'], ['UniSat', 'Bitcoin'], ['WalletConnect', 'Any wallet app']];
  function signIn(step = 'start') {
    if (step === 'start') {
      const d = dialog('Sign in', `
        <p class="small dlg-lead">One tacit1 ID for Bitcoin and Ethereum. Signing in is free and sends nothing.</p>
        <div class="dlg-list">
          <button type="button" class="dlg-row" data-step="wallets"><b>Connect a wallet</b><span>MetaMask, Rabby, Rainbow, Xverse, Leather, UniSat or WalletConnect</span></button>
          <button type="button" class="dlg-row" data-how="passkey"><b>Create with a passkey</b><span>Touch ID, Windows Hello or a security key</span></button>
          <button type="button" class="dlg-row" data-how="key"><b>Import a Tacit private key</b><span>64 hex characters</span></button>
        </div>
        <p class="micro dlg-foot">Every balance recovers from your key plus chain data.</p>`, 'dlg-sign');
      d.querySelector('[data-step]').onclick = () => signIn('wallets');
      d.querySelectorAll('[data-how]').forEach((b) => (b.onclick = () => signIn(b.dataset.how)));
      return;
    }
    if (step === 'wallets') {
      const d = dialog('Connect a wallet', `<div class="dlg-list">${WALLETS.map(([n, c]) => `<button type="button" class="dlg-row dlg-w" data-how="${esc(n)}"><b>${esc(n)}</b><span>${esc(c)}</span></button>`).join('')}</div>
        <button type="button" class="dlg-back small" data-back>Other ways to sign in</button>`, 'dlg-sign');
      d.querySelectorAll('[data-how]').forEach((b) => (b.onclick = () => signIn(b.dataset.how)));
      d.querySelector('[data-back]').onclick = () => signIn('start');
      return;
    }
    const what = step === 'passkey' ? 'Passkeys' : step === 'key' ? 'Imported keys' : step;
    const d = dialog('Design preview', `
      <div class="dlg-art" data-ascii="mark" data-ascii-size="8" data-ascii-scale=".9" aria-hidden="true"></div>
      <p class="small dlg-lead">${esc(what)} ${step === 'passkey' || step === 'key' ? 'are' : 'is'} not connected on this preview. Nothing is read from a wallet and nothing is signed.</p>
      <p class="small">You can still walk through the app with an empty account: every balance reads 0.</p>
      <div class="dlg-acts"><button type="button" class="btn btn-signal" data-go>Continue with an empty account</button><button type="button" class="btn btn-line" data-back>Back</button></div>`, 'dlg-sign');
    d.querySelector('[data-go]').onclick = () => { setSession(true, what); d.close(); toast('Signed in to an empty preview account'); };
    d.querySelector('[data-back]').onclick = () => signIn('start');
    window.TacitAscii?.boot();
  }

  function account() {
    const d = dialog('Your Tacit ID', `
      <div class="kv">
        <div><span>ID</span><b class="mono">${esc(session.id)}</b></div>
        <div><span>Opened with</span><b>${esc(session.how)}</b></div>
        <div><span>Balances</span><b>0 on both chains</b></div>
      </div>
      <div class="dlg-list">
        <a class="dlg-row" href="#/portfolio" data-close><b>Portfolio</b><span>What you hold, private and public, on both chains</span></a>
        <button type="button" class="dlg-row" data-q><b>Quantum-safe key</b><span>A post-quantum lane for your tacit1 ID, backed up by a passkey and 24 words</span></button>
        <button type="button" class="dlg-row" data-seal><b>${document.documentElement.classList.contains('sealed') ? 'Show amounts' : 'Seal amounts'}</b><span>Hide every figure on screen behind a seal</span></button>
      </div>
      <div class="dlg-acts"><button type="button" class="btn btn-line" data-out>Sign out</button></div>`);
    d.querySelector('[data-out]').onclick = () => { setSession(false); d.close(); toast('Signed out'); };
    d.querySelector('[data-seal]').onclick = () => { document.documentElement.classList.toggle('sealed'); d.close(); };
    d.querySelector('[data-q]').onclick = quantum;
  }

  function quantum() {
    const d = dialog('Quantum-safe key', `
      <div class="dlg-art" data-ascii="mark" data-ascii-size="8" data-ascii-scale=".9" aria-hidden="true"></div>
      <p class="small dlg-lead">Adds a post-quantum lane to your tacit1 ID. You keep it with a passkey and a 24-word phrase.</p>
      <div class="dlg-acts"><button type="button" class="btn btn-signal" data-go>${session.in ? 'Create the key' : 'Sign in first'}</button><button type="button" class="btn btn-line" data-close>Not now</button></div>`);
    d.querySelector('[data-go]').onclick = () => { if (!session.in) return signIn(); review({ title: 'Quantum-safe key', rows: [['Lane', 'Post-quantum'], ['Backup', 'Passkey and 24 words']], action: 'Create the key' }); };
    window.TacitAscii?.boot();
  }

  function syncSign() {
    const b = $('#nav-sign');
    if (!b) return;
    b.textContent = session.in ? session.id : 'Sign in';
    b.classList.toggle('is-in', session.in);
  }

  /* asset picker: ids = list of asset ids */
  function pick({ title = 'Pick an asset', ids = Object.keys(ASSETS), current, onPick }) {
    const d = dialog(title, `<div class="dlg-list dlg-assets">${ids.map((id) => {
      const a = ASSETS[id] || { sym: id, name: id, line: '' };
      return `<button type="button" class="dlg-row dlg-a${id === current ? ' is-on' : ''}" data-id="${esc(id)}">${icon(id, 32)}<span class="dlg-a-t"><b>${esc(a.sym)}</b><span>${esc(a.line)}</span></span><span class="dlg-a-bal num">${session.in ? '0' : ''}</span></button>`;
    }).join('')}</div>`, 'dlg-pick');
    d.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => { d.close(); onPick?.(b.dataset.id); }));
  }

  /* review: rows = [[label, value], ...] */
  function review({ title = 'Review', what = '', rows = [], note = '', action = 'Sign and send' }) {
    const d = dialog(title, `
      ${what ? `<p class="dlg-what">${what}</p>` : ''}
      <div class="kv">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>
      ${note ? `<p class="micro dlg-foot">${note}</p>` : ''}
      <div class="dlg-acts"><button type="button" class="btn btn-signal" data-go>${esc(action)}</button><button type="button" class="btn btn-line" data-close>Cancel</button></div>`, 'dlg-review');
    d.querySelector('[data-go]').onclick = () => {
      d.querySelector('.dlg-body').innerHTML = `<div class="dlg-art" data-ascii="mark" data-ascii-size="8" data-ascii-scale=".9" aria-hidden="true"></div>
        <p class="small dlg-lead">Preview only: nothing was signed or sent.</p>
        <p class="small">On tacit.finance this step proves the transaction on your device, then your wallet asks you to sign.</p>
        <div class="dlg-acts"><button type="button" class="btn btn-line" data-close>Close</button></div>`;
      window.TacitAscii?.boot();
    };
  }

  let tt;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600);
  }

  /* ---------------- tickets: behaviour from markup ---------------- */
  function assetBtn(btn, id) {
    const a = ASSETS[id] || ASSETS.tac;
    btn.dataset.asset = id;
    btn.innerHTML = `${icon(id, 24)}<span class="ab-t"><b>${esc(a.sym)}</b>${btn.dataset.chain ? `<small>${esc(btn.dataset.chain)}</small>` : ''}</span>`;
  }
  function syncTickets() {
    $$('.tix-go, .go').forEach((b) => {
      const out = b.dataset.out || 'Sign in', inn = b.dataset.in || b.textContent;
      if (!b.dataset.in) b.dataset.in = inn;
      b.textContent = session.in ? b.dataset.in : out;
    });
    $$('.fld-bal').forEach((el) => { el.textContent = session.in ? `Balance 0` : 'Sign in to see your balance'; });
    $$('[data-when="in"]').forEach((el) => (el.hidden = !session.in));
    $$('[data-when="out"]').forEach((el) => (el.hidden = session.in));
  }
  function collect(tix) {
    const rows = [];
    const shown = (el) => { for (let n = el; n && n !== tix; n = n.parentElement) if (n.hidden) return false; return true; };
    const ch = $$('.chain', tix).filter(shown);
    if (ch.length === 2) rows.push(['Route', esc(ch[0].querySelector('.rp-v').textContent.trim() + ' to ' + ch[1].querySelector('.rp-v').textContent.trim())]);
    $$('.fld', tix).filter(shown).forEach((f) => {
      const lab = $('.fld-l', f)?.textContent.trim();
      if (!lab) return;
      const amt = $('.fld-amt', f), a = $('[data-asset]', f)?.dataset.asset, to = $('.fld-to', f), tx = $('.fld-txt', f);
      if (amt && a) rows.push([lab, `<span class="num">${esc(amt.value || (/\d/.test(amt.placeholder) ? '0' : amt.placeholder))}</span> ${esc(ASSETS[a]?.sym || a)}`]);
      else if (to) rows.push([lab, `<span class="mono">${esc(to.value || 'not set')}</span>`]);
      else if (tx && tx.value) rows.push([lab, /pin/i.test(lab) ? 'Set' : esc(tx.value)]);
    });
    $$('.rows > div, .tix-rows > div', tix).filter(shown).forEach((r) => {
      const dd = $$('dd', r).find(shown);
      if (!dd || dd.classList.contains('mute')) return;
      const v = $('.rp .rp-v', dd)?.textContent || $('.seg [aria-pressed="true"]', dd)?.textContent || dd.textContent;
      rows.push([($('dt', r)?.textContent || '').trim(), esc(v.trim())]);
    });
    return rows;
  }
  document.addEventListener('click', (e) => {
    const t = e.target;
    const ab = t.closest('[data-pick]');
    if (ab) {
      const tix = ab.closest('[data-view]') || ab.closest('.tix') || ab.closest('.box');
      pick({ title: ab.dataset.pickTitle || 'Pick an asset', ids: ab.dataset.pick.split(','), current: ab.dataset.asset, onPick: (id) => { assetBtn(ab, id); tix?.dispatchEvent(new CustomEvent('tacit:pick', { bubbles: true, detail: { id, field: ab.closest('.fld') } })); } });
      return;
    }
    const rp = t.closest('.rp');
    if (rp) { choose(rp); return; }
    const fl = t.closest('.flip');
    if (fl && fl.dataset.flip === 'chains') {
      const scope = fl.closest('[data-view]') || fl.closest('.box'), [a, b] = $$('.chain', scope);
      if (a && b) { const x = a.dataset.value; setChoice(a, b.dataset.value); setChoice(b, x); }
      return;
    }
    if (fl) {
      const tix = fl.closest('[data-view]') || fl.closest('.tix') || fl.closest('.box'), f = $$('.fld', tix);
      if (f.length < 2) return;
      const [a, b] = f.map((x) => $('[data-asset]', x)), [ia, ib] = f.map((x) => $('.fld-amt', x));
      if (a && b) { const x = a.dataset.asset, y = b.dataset.asset, cx = a.dataset.chain, cy = b.dataset.chain; a.dataset.chain = cy || ''; b.dataset.chain = cx || ''; assetBtn(a, y); assetBtn(b, x); }
      if (ia && ib) { const v = ia.value; ia.value = ib.value; ib.value = v; }
      tix.dispatchEvent(new CustomEvent('tacit:flip', { bubbles: true }));
      return;
    }
    const sg = t.closest('.seg > button');
    if (sg) {
      const seg = sg.parentElement;
      $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b === sg)));
      seg.dispatchEvent(new CustomEvent('tacit:seg', { bubbles: true, detail: { value: sg.dataset.v || sg.textContent.trim() } }));
      return;
    }
    const ch = t.closest('[data-fill]');
    if (ch) {
      const inp = $('.fld-amt', ch.closest('.fld') || ch.closest('[data-view]') || ch.closest('.tix'));
      if (inp) { inp.value = session.in && /%|max/i.test(ch.dataset.fill) ? '0' : ch.dataset.fill.replace(/[^\d.]/g, '') || inp.value; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    const go = t.closest('.tix-go, .go');
    if (go) {
      if (!session.in) return signIn();
      const tix = go.closest('[data-view]') || go.closest('.tix') || go.closest('.box');
      review({ title: go.dataset.reviewTitle || 'Review', what: go.dataset.what || '', rows: collect(tix), note: go.dataset.note || '', action: go.dataset.action || 'Sign and send' });
      return;
    }
    const cp = t.closest('[data-copy]');
    if (cp) { navigator.clipboard?.writeText(cp.dataset.copy).then(() => toast('Copied'), () => toast('Copy did not work here')); return; }
    const jp = t.closest('[data-jump]');
    if (jp) { const el = document.getElementById(jp.dataset.jump); if (el) { e.preventDefault(); scrollTo({ top: el.getBoundingClientRect().top + scrollY - 88, behavior: 'smooth' }); } return; }
    if (t.closest('[data-sign]')) { e.preventDefault(); session.in ? account() : signIn(); }
  });
  document.addEventListener('input', (e) => {
    const i = e.target.closest('.fld-amt');
    if (!i) return;
    const v = i.value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    if (v !== i.value) i.value = v;
  });
  document.addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-href]');
    if (row && !e.target.closest('a,button')) location.hash = row.dataset.href;
  });

  /* ---------------- "?" bubbles ---------------- */
  const tipEl = document.createElement('div');
  tipEl.className = 'tip'; tipEl.id = 'tip'; tipEl.setAttribute('role', 'tooltip'); tipEl.hidden = true;
  let tipFor = null;
  function showTip(b) {
    if (!tipEl.isConnected) document.body.append(tipEl);
    tipFor = b; tipEl.textContent = b.dataset.tip; tipEl.hidden = false;
    b.setAttribute('aria-describedby', 'tip'); b.setAttribute('aria-expanded', 'true');
    const r = b.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = r.left + r.width / 2 - w / 2; x = Math.max(12, Math.min(innerWidth - w - 12, x));
    let y = r.bottom + 8; if (y + h > innerHeight - 12) y = r.top - h - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  }
  function hideTip() { if (!tipFor) return; tipFor.removeAttribute('aria-describedby'); tipFor.setAttribute('aria-expanded', 'false'); tipFor = null; tipEl.hidden = true; }
  const finePtr = matchMedia('(hover: hover) and (pointer: fine)');
  document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('.qi'); if (b && finePtr.matches) showTip(b); });
  document.addEventListener('pointerout', (e) => { const b = e.target.closest?.('.qi'); if (b && finePtr.matches && !b.contains(e.relatedTarget)) hideTip(); });
  document.addEventListener('focusin', (e) => { const b = e.target.closest?.('.qi'); if (b) showTip(b); });
  document.addEventListener('focusout', (e) => { if (e.target.closest?.('.qi')) hideTip(); });
  document.addEventListener('click', (e) => { const b = e.target.closest('.qi'); if (b) { e.preventDefault(); tipFor === b ? hideTip() : showTip(b); } else if (tipFor) hideTip(); }, true);
  addEventListener('scroll', hideTip, { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });

  /* ---------------- row picks: a value chosen from a short list ---------------- */
  /* <button class="rp" data-title="Lands in" data-value="pool" data-choices='[["pool","Private pool","Swap again, farm or borrow"], ...]'> */
  function choose(btn) {
    let list = [];
    try { list = JSON.parse(btn.dataset.choices || '[]'); } catch (e) {}
    const d = dialog(btn.dataset.title || 'Choose', `<div class="dlg-list">${list.map(([v, name, line, ic]) => `<button type="button" class="dlg-row${ic ? ' dlg-a' : ''}${v === btn.dataset.value ? ' is-on' : ''}" data-v="${esc(v)}">${ic ? icon(ic, 32) + '<span class="dlg-a-t">' : ''}<b>${esc(name)}</b>${line ? `<span>${esc(line)}</span>` : ''}${ic ? '</span>' : ''}</button>`).join('')}</div>`, 'dlg-pick');
    d.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { d.close(); setChoice(btn, b.dataset.v); }));
  }
  function setChoice(btn, v) {
    let list = [];
    try { list = JSON.parse(btn.dataset.choices || '[]'); } catch (e) {}
    const c = list.find((x) => x[0] === v);
    if (!c) return;
    btn.dataset.value = v;
    const lab = btn.querySelector('.rp-v') || btn;
    lab.innerHTML = (c[3] ? icon(c[3], 20) : '') + `<span>${esc(c[1])}</span>`;
    btn.dispatchEvent(new CustomEvent('tacit:choose', { bubbles: true, detail: { value: v, name: c[1] } }));
  }

  /* ---------------- nav: menus ---------------- */
  const nav = $('.nav'), links = $('#nav-links'), mm = $('#mm'), sheet = $('#nav-sheet');
  const all = [];
  MENU.forEach((m) => {
    if (m.items) m.items.forEach((i) => all.push({ sec: m.key, href: i[0], name: i[1], line: i[2], art: i[3] }));
    if (m.groups) m.groups.forEach(([, l]) => l.forEach((i) => all.push({ sec: 'more', href: i[0], name: i[1], line: i[2], art: i[3] })));
  });
  const ext = (h) => !h.startsWith('#');
  function item(i) { return `<a class="mm-i" href="${i[0]}" data-art="${i[3]}"${/^https?:/.test(i[0]) ? ' rel="noopener"' : ''}><b>${esc(i[1])}</b><span>${esc(i[2])}</span></a>`; }
  if (links) {
    links.innerHTML = MENU.map((m) => m.href && !m.items ? `<a class="nl" href="${m.href}" data-sec="${m.key}">${esc(m.label)}</a>`
      : `<a class="nl" ${m.href ? `href="${m.href}"` : 'href="#" role="button"'} data-sec="${m.key}" data-menu="${m.key}" aria-haspopup="true" aria-expanded="false">${esc(m.label)}</a>`).join('');
  }
  let openKey = null, closeT = 0;
  function openMenu(key, anchor) {
    clearTimeout(closeT);
    const m = MENU.find((x) => x.key === key);
    if (!m || !mm) return;
    if (openKey !== key) {
      const list = m.items ? `<div class="mm-list">${m.items.map(item).join('')}</div>`
        : `<div class="mm-cols">${m.groups.map(([g, l]) => `<div class="mm-col"><p class="mm-g">${esc(g)}</p>${l.map(item).join('')}</div>`).join('')}</div>`;
      mm.innerHTML = `<div class="mm-in${m.groups ? ' mm-wide' : ''}">${list}<div class="mm-art" aria-hidden="true"><canvas></canvas></div></div>`;
      mm.hidden = false;
      const cv = $('canvas', mm);
      requestAnimationFrame(() => drawGlyph(cv, m.art, true));
      $$('.mm-i', mm).forEach((a) => {
        a.addEventListener('pointerenter', () => drawGlyph(cv, a.dataset.art, true));
        a.addEventListener('focus', () => drawGlyph(cv, a.dataset.art, true));
        a.addEventListener('click', () => closeMenu(true));
      });
      openKey = key;
    }
    mm.hidden = false;
    const r = anchor.getBoundingClientRect(), w = mm.firstElementChild.offsetWidth;
    const left = Math.max(16, Math.min(innerWidth - w - 16, r.left + r.width / 2 - w / 2));
    mm.style.left = left + 'px';
    $$('[data-menu]', links).forEach((a) => a.setAttribute('aria-expanded', String(a.dataset.menu === key)));
  }
  function closeMenu(now) {
    clearTimeout(closeT);
    const go = () => { if (mm) mm.hidden = true; openKey = null; $$('[data-menu]', links).forEach((a) => a.setAttribute('aria-expanded', 'false')); };
    now ? go() : (closeT = setTimeout(go, 160));
  }
  if (links && mm) {
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    $$('[data-menu]', links).forEach((a) => {
      a.addEventListener('pointerenter', () => { if (fine.matches) openMenu(a.dataset.menu, a); });
      a.addEventListener('pointerleave', () => closeMenu());
      a.addEventListener('focus', () => openMenu(a.dataset.menu, a));
      a.addEventListener('click', (e) => {
        if (!a.getAttribute('href') || a.getAttribute('href') === '#' || !fine.matches) { e.preventDefault(); openKey === a.dataset.menu ? closeMenu(true) : openMenu(a.dataset.menu, a); }
        else closeMenu(true);
      });
    });
    $$('a.nl:not([data-menu])', links).forEach((a) => a.addEventListener('pointerenter', () => closeMenu(true)));
    mm.addEventListener('pointerenter', () => clearTimeout(closeT));
    mm.addEventListener('pointerleave', () => closeMenu());
    mm.addEventListener('focusout', (e) => { if (!mm.contains(e.relatedTarget) && !links.contains(e.relatedTarget)) closeMenu(true); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(true); closeSheet(); } });
    addEventListener('scroll', () => { if (openKey) closeMenu(true); }, { passive: true });
  }
  /* phone sheet */
  const menuBtn = $('.nav-menu');
  function closeSheet() { if (!sheet || sheet.hidden) return; sheet.hidden = true; menuBtn?.setAttribute('aria-expanded', 'false'); if (menuBtn) menuBtn.textContent = 'Menu'; document.documentElement.classList.remove('sheet-open'); }
  if (sheet) {
    sheet.innerHTML = `<div class="ns-in">${MENU.map((m) => {
      const its = m.items || (m.groups ? m.groups.flatMap(([, l]) => l) : null);
      return `<div class="ns-sec"><a class="ns-h" href="${m.href || '#/assets'}">${esc(m.label)}</a>${its ? `<div class="ns-items">${its.map((i) => `<a href="${i[0]}">${esc(i[1])}</a>`).join('')}</div>` : ''}</div>`;
    }).join('')}<div class="ns-sec"><a class="ns-h" href="#/portfolio">Portfolio</a></div></div>`;
    sheet.addEventListener('click', (e) => { if (e.target.closest('a')) closeSheet(); });
    menuBtn?.addEventListener('click', () => {
      const open = sheet.hidden;
      sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.textContent = open ? 'Close' : 'Menu';
      document.documentElement.classList.toggle('sheet-open', open);
    });
  }
  $('#nav-sign')?.addEventListener('click', () => (session.in ? account() : signIn()));

  /* ---------------- router ---------------- */
  const landing = $('#landing'), pages = $('#pages'), foot = $('#app-foot');
  const TITLE = document.title;
  let last = '';
  function parse() {
    const h = location.hash;
    if (!h.startsWith('#/')) return null;
    const [path, q] = h.slice(2).split('?');
    return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(q || '') };
  }
  function route() {
    const r = parse();
    closeMenu(true); closeSheet();
    if (!r || !r.parts.length) {
      const was = document.body.classList.contains('in-app');
      document.body.classList.remove('in-app');
      if (landing) landing.hidden = false;
      $$('.page', pages).forEach((p) => (p.hidden = true));
      if (foot) foot.hidden = true;
      document.title = TITLE;
      $$('[data-sec]', links).forEach((a) => a.removeAttribute('aria-current'));
      $('.nav-pf')?.removeAttribute('aria-current');
      if (was && !location.hash.slice(1)) scrollTo(0, 0);
      if (was) emit('tacit:show', { section: '*' });
      last = '';
      emit('tacit:tone');
      return;
    }
    const al = ALIAS[r.parts.slice(0, 2).join('/')] || ALIAS[r.parts[0]];
    if (al && !(r.parts.length === 1 && $(`.page[data-page="${CSS.escape(r.parts[0])}"]`, pages))) { location.replace(al); return; }
    let [pk, view] = r.parts;
    let page = pages && $(`.page[data-page="${CSS.escape(pk)}"]`, pages);
    if (!page) { page = pages && $('.page[data-page="missing"]', pages); }
    document.body.classList.add('in-app');
    if (landing) landing.hidden = true;
    if (foot) foot.hidden = false;
    $$('.page', pages).forEach((p) => (p.hidden = p !== page));
    if (!page) return;
    const views = $$('[data-view]', page).filter((v) => v.closest('.page') === page && v.tagName !== 'A');
    if (views.length) {
      const names = views.map((v) => v.dataset.view);
      if (!view || !names.includes(view)) view = page.dataset.defaultView || names[0];
      views.forEach((v) => (v.hidden = v.dataset.view !== view));
      $$('a[data-view]', page).forEach((a) => (a.dataset.view === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    }
    const tab = view && $(`a[data-view="${CSS.escape(view)}"]`, page);
    document.title = `${tab ? tab.textContent.trim() + ', ' : ''}${page.dataset.title || pk} | Tacit`;
    const sec = pk === 'rewards' ? 'earn' : MENU.find((m) => m.key === pk) ? pk : (all.find((i) => i.href === '#/' + pk) ? 'more' : '');
    $$('[data-sec]', links).forEach((a) => (a.dataset.sec === sec ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    pk === 'portfolio' ? $('.nav-pf')?.setAttribute('aria-current', 'page') : $('.nav-pf')?.removeAttribute('aria-current');
    const key = pk + '/' + (view || '');
    if (key !== last) {
      if (last.split('/')[0] !== pk) scrollTo(0, 0);
      const h = $('h1', page); if (h && last && last.split('/')[0] !== pk) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    last = key;
    requestAnimationFrame(() => $$('canvas[data-glyph]', page).forEach((c) => drawGlyph(c, c.dataset.glyph, true, +c.dataset.size || 0)));
    syncTickets();
    emit('tacit:view', { page: pk, view, parts: r.parts, q: r.q });
    emit('tacit:show', { section: '*' });
    emit('tacit:tone');
  }
  addEventListener('hashchange', route);
  document.addEventListener('tacit:theme', () => { const p = $('.page:not([hidden])', pages); if (p) $$('canvas[data-glyph]', p).forEach((c) => drawGlyph(c, c.dataset.glyph, true, +c.dataset.size || 0)); });

  /* ---------------- boot ---------------- */
  window.Tacit = { assets: ASSETS, icon, session, signIn: () => signIn(), account, pick, review, toast, go: (h) => (location.hash = h), menu: MENU, logo: LOGO, esc, glyph: drawGlyph, setChoice, assetBtn, quantum, dialog };
  function boot() {
    document.documentElement.classList.toggle('signed-in', session.in);
    $$('.ab[data-asset]').forEach((b) => assetBtn(b, b.dataset.asset));
    syncSign();
    route();
    if (parse()?.q.get('quantum') === '1') quantum();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
