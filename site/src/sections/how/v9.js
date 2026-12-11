/* How it works v9: a slider moves one note from Bitcoin to Ethereum. Both boxes report what their chain knows, and the
   proof between them is drawn in characters: 24 confirmation blocks fill, then the note crosses. Until the visitor
   touches the slider it moves on its own while the section is on screen (never under reduced motion). */
(() => {
  const root = document.querySelector('#how > .v[data-v="9"]');
  const A = window.TacitArt8;
  if (!root || !A) return;
  const $ = (r) => root.querySelector(`[data-role="${r}"]`);
  const range = root.querySelector('.h9-range');
  const marks = [...root.querySelectorAll('.h9-marks span')];
  const btc = root.querySelector('[data-side="btc"]'), eth = root.querySelector('[data-side="eth"]');
  const bFld = btc.querySelector('.h9-fld'), eFld = $('e-fld');
  const B = { state: $('b-state'), inn: $('b-in'), fee: $('b-fee') };
  const E = { state: $('e-state'), conf: $('e-conf'), proof: $('e-proof'), empty: $('e-empty'), seal: $('e-seal') };
  const say = $('say');

  const BURN = 0.26, PROVEN = 0.74, HERE = 0.88;
  const SAY = [
    'Your note is on Bitcoin. Its amount is sealed, and only your key can read it.',
    'You burn the note on Bitcoin and pay the fee in BTC alone. The amount stays sealed.',
    'A relay of every Bitcoin header feeds an SP1 program that proves the burn. Ethereum waits for 24 confirmations.',
    'Ethereum checks the proof. Nobody signs anything: no multisig, no federation, no attestor set.',
    'The same commitment is now spendable in the private pool on Ethereum, with your key alone.',
  ];
  let v = 0, phase = -1;
  const put = (el, s) => { if (el.textContent !== s) el.textContent = s; };

  function render(x) {
    v = x;
    range.style.setProperty('--p', (x * 100).toFixed(1) + '%');
    const ph = x < 0.2 ? 0 : x < BURN + 0.02 ? 1 : x < PROVEN ? 2 : x < HERE ? 3 : 4;
    const conf = x < BURN ? 0 : x >= PROVEN ? 24 : Math.floor(((x - BURN) / (PROVEN - BURN)) * 24);
    put(B.state, x < 0.2 ? 'Unspent' : 'Burned');
    put(B.inn, x < 0.2 ? 'A Taproot envelope' : 'Nothing now');
    put(B.fee, x < 0.2 ? 'Nothing yet' : 'BTC only');
    bFld.classList.toggle('gone', x >= 0.2);
    bFld.classList.toggle('priv', x < 0.2);
    put(E.conf, conf + ' of 24');
    put(E.proof, x < BURN ? 'Waiting' : x < PROVEN ? 'Being proven' : 'Accepted');
    const here = x >= HERE;
    put(E.state, here ? 'Spendable' : 'Not here yet');
    E.empty.hidden = here; E.seal.hidden = !here;
    eFld.classList.toggle('priv', here);
    E.proof.classList.toggle('yours', x >= PROVEN && x < HERE);
    btc.classList.toggle('lit', x < 0.2);
    eth.classList.toggle('lit', here);
    marks.forEach((m, i) => m.classList.toggle('on', i === [0, 1, 1, 2, 3][ph]));
    if (ph !== phase) { phase = ph; say.textContent = SAY[ph]; }
    range.setAttribute('aria-valuetext', SAY[ph]);
    if (+range.value !== Math.round(x * 1000)) range.value = Math.round(x * 1000);
    if (A.reduce) scene.draw();
  }

  /* the visitor takes over as soon as they touch it */
  let auto = !A.reduce, hold = 0;
  const take = () => { auto = false; };
  range.addEventListener('pointerdown', take);
  range.addEventListener('keydown', take);
  range.addEventListener('input', () => { take(); render(+range.value / 1000); });

  const ease = (q) => (q < 0 ? 0 : q > 1 ? 1 : q * q * (3 - 2 * q));
  const lerp = (a, b, k) => a + (b - a) * k;
  let lastT = 0;
  const scene = A.art(root.querySelector('.h9-art'), {
    res: 0.5, fps: 24,
    size: (W) => (W > 380 ? 12 : 11),
    draw(S, t) {
      const dt = Math.max(0, Math.min(0.2, t - lastT)); lastT = t;
      if (auto) {
        if (hold > 0) hold -= dt;
        else if (v >= 1) { render(0); hold = 1.2; }
        else { const nx = Math.min(1, v + dt / 11); render(nx); if (nx >= 1) hold = 2.5; }
      }
      /* painted glyph by glyph, so each confirmation block reads as one block */
      const c = S.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.cv.width, S.cv.height);
      const cols = S.cols, rows = S.rows, wide = S.W > S.H * 1.4;
      const C = wide ? 12 : 6, Rn = wide ? 2 : 4;
      const bw = Math.max(3, Math.min(8, Math.floor((cols - 2 - (C - 1)) / C)));
      const TW = C * bw + (C - 1), TH = Rn * 2 + (Rn - 1);
      const ox = Math.floor((cols - TW) / 2), lane = Math.max(1, Math.floor((rows - TH - 4) / 2)), oy = lane + 4;
      const conf = v < BURN ? 0 : v >= PROVEN ? 24 : ((v - BURN) / (PROVEN - BURN)) * 24;
      const dim = [], ink = [], sig = [];
      /* the 24 confirmations: filled ones solid, the one being mined flickering, the rest as outlines */
      for (let k = 0; k < 24; k++) {
        const col = wide ? Math.floor(k / Rn) : k % C, row = wide ? Rn - 1 - (k % Rn) : Rn - 1 - Math.floor(k / C);
        const bx = ox + col * (bw + 1), by = oy + row * 3;
        const f = conf - k;
        for (let q = 0; q < bw; q++) {
          if (f >= 1) { ink.push(bx + q, by, '#', bx + q, by + 1, '#'); }
          else if (f > 0) { const g = '%x#*'[(q + Math.floor(t * 8)) % 4]; ink.push(bx + q, by, g, bx + q, by + 1, g); }
          else { const e = q === 0 || q === bw - 1 ? '+' : '-'; dim.push(bx + q, by, e, bx + q, by + 1, e); }
        }
      }
      /* the lane from the Bitcoin box to the Ethereum box, the travelled part drawn brighter */
      const ns = 4;
      let nc;
      const mid = Math.round(cols / 2 - ns / 2);
      if (v < 0.2) nc = Math.round(lerp(0, 2, ease(v / 0.2)));
      else if (v < BURN) nc = Math.round(lerp(2, mid, ease((v - 0.2) / (BURN - 0.2))));
      else if (v < PROVEN) nc = mid;
      else nc = Math.round(lerp(mid, cols - ns, ease((v - PROVEN) / (HERE - PROVEN))));
      for (let q = 0; q < cols; q++) {
        if (q >= nc && q < nc + ns) continue;
        if (q < nc) ink.push(q, lane, '=', q, lane + 1, '=');
        else if (q % 3 !== 2) dim.push(q, lane, '-', q, lane + 1, '-');
      }
      for (let q = 0; q < ns; q++) sig.push(nc + q, lane, '#', nc + q, lane + 1, '#');
      A.paint(S, [[S.col.base, 0.7, dim], [S.col.ink, 0.95, ink], [S.col.sig, 1, sig]]);
      return false;
    },
  });

  render(A.reduce ? 0.5 : 0);
  /* the live Bitcoin height in the Bitcoin box */
  const tip = $('tip'), hv = $('height');
  async function read() {
    if (root.offsetParent === null) return;
    const n = await A.height();
    if (n) { hv.textContent = n.toLocaleString('en-US'); tip.hidden = false; }
  }
  let timer = 0;
  new IntersectionObserver((es) => {
    clearInterval(timer);
    if (es[0].isIntersecting) { read(); timer = setInterval(read, 60000); }
  }).observe(root);
})();
