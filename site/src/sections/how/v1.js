/* How it works, product first: one bridge followed through its four steps, the confirmations counted up to 24.
   The current Bitcoin height and fee rate come from mempool.space, with quiet fallbacks. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#how > .v[data-v="1"]');
  if (!D || !root) return;
  const k = (key) => root.querySelector('[data-k="' + key + '"]');
  const steps = [...root.querySelectorAll('.w1-steps li')], stops = [...root.querySelectorAll('.w1-track b')];
  const track = root.querySelector('.w1-track'), conf = k('conf'), state = k('state');
  const STATE = ['Burned on Bitcoin', 'Waiting for 24 confirmations', 'Proving on Ethereum', 'Arrived, private in the pool'];

  function at(i, c) {
    steps.forEach((s, j) => { s.classList.toggle('is-on', j === i); s.classList.toggle('is-done', j < i); });
    const p = i === 0 ? 0 : i === 1 ? c / 24 / 3 : i / 3;
    stops.forEach((b, j) => b.classList.toggle('is-done', j / 3 <= p + 1e-6));
    track.style.setProperty('--p', p);
    conf.textContent = String(c);
    state.textContent = STATE[i];
  }

  /* live Bitcoin: the tip height and the fee rate a burn would pay now */
  D.json('https://mempool.space/api/blocks/tip/height').then((h) => {
    if (!(+h > 0)) return;
    k('tip').textContent = 'Bitcoin is at block ' + (+h).toLocaleString('en-US');
    k('clear').textContent = 'A burn made now clears after block ' + (+h + 24).toLocaleString('en-US') + '.';
  });
  D.json('https://mempool.space/api/v1/fees/recommended').then((f) => {
    if (f && +f.fastestFee > 0) k('fee').textContent = 'Fee rate now: ' + f.fastestFee + ' sat/vB.';
  });

  D.scene('how', async (c) => {
    if (c.reduce) { at(3, 24); return; }
    for (;;) {
      at(0, 0);
      await c.wait(1800);
      for (let n = 1; n <= 24; n++) { at(1, n); await c.wait(n < 22 ? 190 : 320); }
      await c.wait(500);
      at(2, 24);
      await c.wait(2000);
      at(3, 24);
      await c.wait(4200);
    }
  });
  at(3, 24);
})();
