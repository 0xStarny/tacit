(() => {
  // Watermark: the tint only drifts while the footer is on screen.
  const wm = document.querySelector('#footer .f3-mark');
  if (!wm || !('IntersectionObserver' in window)) return;
  const set = (on) => wm.querySelectorAll('i').forEach((i) => { i.style.animationPlayState = on ? 'running' : 'paused'; });
  set(false);
  new IntersectionObserver((es) => es.forEach((e) => set(e.isIntersecting)), { rootMargin: '80px' }).observe(wm);
  document.addEventListener('tacit:show', (e) => {
    if (e.detail.section === 'footer' && e.detail.v !== 3) set(false);
  });
})();
