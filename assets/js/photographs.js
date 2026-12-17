(() => {
  const grids = [...document.querySelectorAll('.photographs')];
  const tabs = [...document.querySelectorAll('.photo-collections a')];
  let grid, links;
  const viewer = document.querySelector('.photo-view');
  const photo = viewer.querySelector('img');
  document.querySelectorAll('.header-nav a').forEach(a => {
    if (a.pathname === location.pathname) a.setAttribute('aria-current', 'page');
  });

  // Place each print in the shorter column, keeping keyboard and mobile order.
  function arrange() {
    const gap = parseFloat(getComputedStyle(grid).columnGap);
    const width = (grid.clientWidth - gap) / 2;
    const heights = [0, 0];
    for (const link of links) {
      const column = heights[0] <= heights[1] ? 0 : 1;
      const img = link.querySelector('img');
      const height = Math.ceil(width * img.getAttribute('height') / img.getAttribute('width'));
      link.style.setProperty('--col', column + 1);
      link.style.setProperty('--row', heights[column] + 1);
      link.style.setProperty('--span', height);
      heights[column] += height + Math.round(gap);
    }
    grid.classList.add('arranged');
  }
  function selectCollection() {
    if (viewer.open) viewer.close();
    grid = grids.find(item => '#' + item.id === location.hash) || grids[0];
    grids.forEach(item => item.hidden = item !== grid);
    tabs.forEach(tab => {
      if (tab.hash === '#' + grid.id) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });
    links = [...grid.querySelectorAll('a')];
    arrange();
  }
  tabs.forEach(tab => tab.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== tab.hash) history.pushState(null, '', tab.hash);
    selectCollection();
  }));
  window.addEventListener('popstate', selectCollection);
  selectCollection();
  window.addEventListener('resize', arrange);
  let index = 0;
  function display(i) {
    index = (i + links.length) % links.length;
    photo.alt = links[index].querySelector('img').alt;
    photo.src = links[index].href;
  }
  document.querySelectorAll('.photographs a').forEach(link => link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    display(links.indexOf(link));
    viewer.showModal();
  }));
  viewer.querySelector('.dismiss').onclick = () => viewer.close();
  viewer.querySelector('.prev').onclick = () => display(index - 1);
  viewer.querySelector('.next').onclick = () => display(index + 1);
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') display(index + 1);
    if (e.key === 'ArrowLeft') display(index - 1);
  });
  viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
  let start;
  viewer.ontouchstart = e => { start = e.touches.length === 1 ? e.touches[0] : null; };
  viewer.ontouchend = e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.5)) display(index + (dx < 0 ? 1 : -1));
    start = null;
  };
})();
