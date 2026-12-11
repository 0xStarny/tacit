/* Build, product first: the file browser walks through the documents by itself until the visitor picks one. */
(() => {
  const D = window.TacitD1;
  const root = document.querySelector('#build > .v[data-v="1"]');
  if (!D || !root) return;
  const files = [...root.querySelectorAll('.b1-f')];
  const k = (key) => root.querySelector('[data-k="' + key + '"]');
  let user = false, cur = files[0];

  function pick(f) {
    cur = f;
    files.forEach((x) => x.setAttribute('aria-selected', String(x === f)));
    k('path').textContent = f.dataset.path;
    k('t').textContent = f.dataset.t;
    k('d').textContent = f.dataset.d;
    k('go').href = f.dataset.href;
  }

  const scene = D.scene('build', async (c) => {
    if (user || c.reduce) return;
    for (;;) {
      await c.wait(3600);
      pick(files[(files.indexOf(cur) + 1) % files.length]);
    }
  });

  files.forEach((f) => f.addEventListener('click', () => {
    user = true;
    pick(f);
    if (scene) scene.restart();
  }));
})();
