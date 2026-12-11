/* Verify v7: the code window's tabs, line numbers and copy button. */
(() => {
  const root = document.querySelector('#verify > .v[data-v="7"]');
  if (!root) return;
  const files = [...root.querySelectorAll('.z7v-file')];
  const tabs = [...root.querySelectorAll('.z7v-head .box-tabs a')];
  const cap = root.querySelector('[data-role="cap"]');
  const copy = root.querySelector('[data-role="copy"]');
  files.forEach((f) => {
    const code = f.querySelector('code');
    f.dataset.text = code.textContent;
    code.innerHTML = code.innerHTML.split('\n').map((l) => `<span class="ln">${l}</span>`).join('');
  });
  let at = 0;
  function show(i) {
    at = i;
    files.forEach((f, k) => { f.hidden = k !== i; });
    tabs.forEach((a, k) => { k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.setAttribute('aria-selected', String(k === i)); });
    cap.textContent = files[i].dataset.cap;
    copy.textContent = 'Copy';
  }
  tabs.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); show(k); }));
  copy.addEventListener('click', () => {
    const done = () => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); };
    navigator.clipboard?.writeText(files[at].dataset.text).then(done, () => {});
  });
  show(0);
})();
