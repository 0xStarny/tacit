(() => {
  // Colour swatches: select one to copy its hex.
  const tip = document.querySelector('.sw-tip');
  document.querySelectorAll('.sw[data-hex]').forEach((b) => {
    b.addEventListener('click', async () => {
      const hex = b.dataset.hex;
      try { await navigator.clipboard.writeText(hex); } catch (e) { /* clipboard refused: the hex stays visible on the tile */ }
      document.querySelectorAll('.sw.copied').forEach((x) => x.classList.remove('copied'));
      b.classList.add('copied');
      if (tip) tip.textContent = `${b.querySelector('b').textContent} copied: ${hex}`;
      clearTimeout(b._t);
      b._t = setTimeout(() => b.classList.remove('copied'), 1600);
    });
  });
})();
