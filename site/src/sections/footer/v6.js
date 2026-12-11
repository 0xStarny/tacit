/* Footer, direction 6: a strip of the projects built with Tacit along the foot of the closing panel (the dark box's band
   is the shared ASCII flow), and under the map the wordmark, set huge in characters and cropped by the page's edge. */
(() => {
  const D = window.TacitD6;
  const root = document.querySelector('#footer > .v[data-v="6"]');
  if (!D || !root) return;
  D.marquee(root);

  D.art(root.querySelector('.f6-word'), (x, W, H, t) => {
    let fs = Math.min(W * 0.4, H * 1.3);
    x.font = `700 ${fs}px "Schibsted Grotesk", sans-serif`;
    x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) x.letterSpacing = '-0.03em';
    const word = 'tacit';
    let w = x.measureText(word).width;
    if (w > W * 0.96) { fs *= (W * 0.96) / w; x.font = `700 ${fs}px "Schibsted Grotesk", sans-serif`; w = x.measureText(word).width; }
    const y = H + fs * 0.08, x0 = (W - w) / 2;
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(240,240,237,1)'); g.addColorStop(1, 'rgba(240,240,237,.45)');
    x.fillStyle = g;
    x.fillText(word, x0, y);
    /* a band of light crosses the letters slowly, so the glyphs shift density as it passes */
    x.globalCompositeOperation = 'source-atop';
    const bx = ((t * 60) % (W + 600)) - 300;
    const l = x.createLinearGradient(bx - 220, 0, bx + 220, 0);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.55)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = l; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
  }, { size: 11, k: 2 });
})();
