/* Privacy v4: the switch reads the sealed page as anyone or as your key. */
(() => {
  const box = document.querySelector('#privacy > .v[data-v="4"] .pv4-sealed');
  if (!box) return;
  const say = box.querySelector('.pv4-say');
  box.addEventListener('tacit:seg', (e) => {
    const key = e.detail && e.detail.value === 'key';
    box.dataset.read = key ? 'key' : 'anyone';
    if (say) say.textContent = key ? 'Your key opens your own lines, and nobody else\'s.' : 'Anyone can check the proofs. Nobody can read these lines.';
  });
})();
