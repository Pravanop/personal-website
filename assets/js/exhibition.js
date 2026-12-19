(() => {
  const gallery = document.querySelector('.exhibition');
  const rooms = [...gallery.querySelectorAll('.room')];
  const links = [...gallery.querySelectorAll('nav a')];
  const controls = gallery.querySelector('.art-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const status = controls.querySelector('output');
  const dialog = document.getElementById('lightbox');
  let room, index;
  function show(position) {
    const pieces = [...room.children];
    index = (position + pieces.length) % pieces.length;
    pieces.forEach((piece, i) => {
      piece.hidden = i !== index;
    });
    const current = pieces[index];
    current.querySelector('img').loading = 'eager';
    status.textContent = (index + 1) + ' / ' + pieces.length;
    status.setAttribute('aria-label', current.querySelector('h2').textContent + ', ' + status.textContent);
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      current.animate([{opacity: 0, transform: 'translateX(14px)'}, {opacity: 1, transform: 'none'}], {duration: 260});
    }
  }
  function select() {
    room = rooms.find(item => '#' + item.id === location.hash) || rooms[0];
    rooms.forEach(item => item.hidden = item !== room);
    links.forEach(link => {
      if (link.hash === '#' + room.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    show(0);
  }
  links.forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    select();
  }));
  window.addEventListener('popstate', select);
  previous.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  document.addEventListener('keydown', event => {
    if (!dialog.hidden || document.querySelector("dialog[open]") || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const onFrame = room.contains(document.activeElement);
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    if (onFrame) room.querySelector('figure:not([hidden]) button').focus({preventScroll:true});
  });
  let start;
  gallery.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && room.contains(e.target) ? e.touches[0] : null;
  }, {passive:true});
  gallery.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) show(index + (dx < 0 ? 1 : -1));
    start = null;
  });
  select();
  controls.hidden = false;
})();
