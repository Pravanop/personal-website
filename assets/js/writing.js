(() => {
  const shelf = document.querySelector('.shelf');
  const entries = [...shelf.children];
  const controls = document.querySelector('.shelf-controls');
  const [prev, next] = controls.querySelectorAll('button');
  const status = controls.querySelector('output');
  if (entries.length < 2) return;
  const step = () => entries[1].offsetLeft - entries[0].offsetLeft;
  const current = () => Math.round(shelf.scrollLeft / step());
  function update() {
    const first = current();
    const shown = Math.round((shelf.clientWidth - entries[0].offsetWidth) / step()) + 1;
    controls.hidden = entries.length <= shown;
    prev.disabled = first === 0;
    next.disabled = first + shown >= entries.length;
    status.textContent = (first + 1) + (shown > 1 ? '–' + (first + shown) : '') + ' / ' + entries.length;
  }
  function move(direction) {
    shelf.scrollTo({left: (current() + direction) * step()});
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  shelf.addEventListener('keydown', event => {
    if (event.altKey || !['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const dir = event.key === 'ArrowRight' ? 1 : -1;
    if (event.target === shelf) move(dir);
    else entries[entries.indexOf(event.target) + dir]?.focus();
  });
  shelf.addEventListener('scroll', update, {passive: true});
  new ResizeObserver(update).observe(shelf);
  update();
})();
