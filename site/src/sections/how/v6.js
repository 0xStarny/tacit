/* How it works v6: the proof mark crosses only while this variant is on screen; a still frame for reduced motion. */
(() => {
  const root = document.querySelector('#how > .v[data-v="6"]');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  const sync = () => root.classList.toggle('h6-on', seen && !reduce && !root.hidden);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(root);
  document.addEventListener('tacit:show', sync);
})();
