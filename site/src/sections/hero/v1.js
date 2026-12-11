/* Hero, product first: the app's box plays a swap, a bridge and a send by itself, typing its amounts and signing.
   The ledger under the headline then prints what anyone reading the chain sees: seals where the amounts were.
   Quotes and fees come from the public prices the app reads (window.Tacit), with quiet fallbacks. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#hero > .v[data-v="1"]');
  if (!D || !root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];
  const k = (r, key) => r.querySelector('[data-k="' + key + '"]');

  const ORDER = ['swap', 'bridge', 'send'];
  const WHERE = { swap: 'On Ethereum', bridge: 'Bitcoin to Ethereum', send: 'On the Tacit chain' };
  const SEEN = { swap: 'Ethereum, in the pool', bridge: 'Bitcoin, in a Taproot envelope', send: 'The Tacit chain, settled on Ethereum' };
  const DEMO = { swap: '0.25', bridge: '250', send: '40' };
  const TO = 'alice.wei';

  const tabs = $$('.h1-tabs [data-m]');
  const scenes = {};
  $$('.h1-scene').forEach((s) => { scenes[s.dataset.m] = s; });
  const ledger = $('.h1-ledger'), where = $('.h1-where'), seen = k(ledger, 'where');
  const filled = {};
  let mode = 'swap';

  /* the box's body takes the height of the action shown; the stage keeps room for the tallest, so the text never moves */
  const wrapEl = $('.h1-scenes'), box = $('.h1-box'), stage = $('.h1-stage');
  wrapEl.classList.remove('is-static');
  function size() {
    const hs = ORDER.map((x) => scenes[x].offsetHeight), max = Math.max(...hs);
    wrapEl.style.height = scenes[mode].offsetHeight + 'px';
    stage.style.minHeight = (box.offsetHeight - wrapEl.offsetHeight + max) + 'px';
  }
  let rs = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(size); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);

  function show(m) {
    mode = m;
    tabs.forEach((t) => { const on = t.dataset.m === m; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    ORDER.forEach((x) => scenes[x].classList.toggle('on', x === m));
    $$('.h1-ch', ledger).forEach((c) => c.classList.toggle('on', c.dataset.m === m));
    where.textContent = WHERE[m];
    seen.textContent = SEEN[m];
    size();
  }

  function button(m, state) {
    const g = k(scenes[m], 'go'), t = g.querySelector('span');
    g.classList.toggle('is-idle', state === 'idle');
    g.classList.toggle('is-busy', state === 'busy');
    t.textContent = state === 'idle' ? 'Enter an amount' : g.dataset[state];
  }

  /* the amounts a box shows for what has been typed; out: the receiving side is filled in */
  function values(m, typed, out) {
    const s = scenes[m], p = D.px() || {}, a = parseFloat(typed) || 0;
    filled[m] = !!out;
    k(s, 'amt').textContent = typed;
    const priceA = m === 'swap' ? p.eth : p.tac;
    k(s, 'usd-a').textContent = !a ? '≈ $0' : priceA ? '≈ $' + D.usd(a * priceA) : '';
    if (m === 'swap') {
      const o = k(s, 'out'), ub = k(s, 'usd-b'), rate = k(s, 'rate');
      const q = p.eth > 0 && p.tac > 0 ? p.eth / p.tac : 0;
      o.classList.remove('is-text');
      rate.classList.toggle('n', !!(out && q));
      if (!out) { o.textContent = ''; ub.textContent = '≈ $0'; rate.textContent = 'Quoted when you review'; }
      else if (q) { o.textContent = D.num(a * q); ub.textContent = '≈ $' + D.usd(a * p.eth); rate.textContent = '1 ETH = ' + D.num(q) + ' TAC'; }
      else { o.textContent = 'Quoted by the pool'; o.classList.add('is-text'); ub.textContent = ''; rate.textContent = 'Quoted when you review'; }
    }
    if (m === 'bridge') {
      k(s, 'out').textContent = out ? typed : '';
      k(s, 'usd-b').textContent = out && a && p.tac ? '≈ $' + D.usd(a * p.tac) : '≈ $0';
    }
  }

  function fee() {
    const p = D.px() || {};
    k(scenes.bridge, 'fee').textContent = p.satvb > 0 ? p.satvb + ' sat/vB now' : 'Paid in sats';
  }

  function reset(m) {
    values(m, '', false);
    if (m === 'send') k(scenes.send, 'to').textContent = '';
    button(m, 'idle');
    ledger.classList.remove('is-printed');
  }
  function final(m) {
    values(m, DEMO[m], true);
    if (m === 'send') k(scenes.send, 'to').textContent = TO;
    button(m, 'done');
  }

  async function type(ctl, field, text, put) {
    field.classList.add('typing');
    for (let i = 1; i <= text.length; i++) {
      await ctl.wait(90 + Math.random() * 90);
      put(text.slice(0, i));
    }
    await ctl.wait(260);
    field.classList.remove('typing');
  }

  async function run(ctl, m) {
    const s = scenes[m];
    reset(m);
    await ctl.wait(700);
    if (m === 'send') await type(ctl, k(s, 'f-to'), TO, (v) => { k(s, 'to').textContent = v; });
    await type(ctl, k(s, 'a'), DEMO[m], (v) => values(m, v, false));
    if (m !== 'send') {
      const flip = $('.h1-flip:not(.h1-flip-x)', s);
      if (flip) flip.classList.toggle('is-turn');
      await ctl.wait(220);
      values(m, DEMO[m], true);
    }
    await ctl.wait(520);
    button(m, 'ready');
    await ctl.wait(1200);
    button(m, 'busy');
    await ctl.wait(1700);
    button(m, 'done');
    ledger.classList.add('is-printed');
    await ctl.wait(3600);
  }

  function stamps() {
    if (window.Tacit && window.Tacit.stamp) $$('.fld[data-stamp]').forEach((f) => window.Tacit.stamp(f));
  }

  const ctl = D.scene('hero', async (c) => {
    fee();
    size();
    requestAnimationFrame(stamps);
    if (c.reduce) {
      ORDER.forEach(final);
      show(mode);
      ledger.classList.add('is-printed');
      return;
    }
    let i = ORDER.indexOf(mode);
    for (;;) {
      const m = ORDER[i % ORDER.length];
      show(m);
      await run(c, m);
      i++;
    }
  });

  D.onPrices(() => {
    fee();
    ORDER.forEach((m) => { if (filled[m]) values(m, DEMO[m], true); });
  });

  /* the visitor picks a tab: that action plays from the start, then the others follow */
  function pick(m) {
    show(m);
    if (ctl) ctl.restart();
  }
  tabs.forEach((t) => t.addEventListener('click', () => pick(t.dataset.m)));
  $('.h1-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = ORDER.indexOf(mode), n = ORDER[(i + (e.key === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length];
    pick(n);
    tabs.find((t) => t.dataset.m === n).focus();
    e.preventDefault();
  });

  /* a still, complete frame until the scene starts (no script timing, reduced motion, hidden tab) */
  show('swap');
  final('swap');
  ledger.classList.add('is-printed');
})();
