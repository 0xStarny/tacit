/* Privacy, product first: the receipt switches between your view and the chain's view by itself until the
   visitor uses the switch. The amount received is the hero's swap, quoted from the public prices. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#privacy > .v[data-v="1"]');
  if (!D || !root) return;
  const box = root.querySelector('.p1-box'), sw = root.querySelector('.p1-sw'), get = root.querySelector('[data-k="get"]');
  let user = false;

  function set(on) {
    sw.setAttribute('aria-checked', String(on));
    box.classList.toggle('is-chain', !on);
  }

  const scene = D.scene('privacy', async (c) => {
    if (user || c.reduce) return;
    for (;;) {
      await c.wait(2400);
      set(false);
      await c.wait(4200);
      set(true);
    }
  });

  sw.addEventListener('click', () => {
    user = true;
    set(sw.getAttribute('aria-checked') !== 'true');
    if (scene) scene.restart();
  });

  D.onPrices((p) => {
    if (p && p.eth > 0 && p.tac > 0) get.textContent = '≈ ' + D.num(0.25 * p.eth / p.tac) + ' TAC';
  });
})();
