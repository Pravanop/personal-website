(() => {
  const $ = id => document.getElementById(id);
  const detail = $('print-detail');
  const bag = $('print-bag');
  const opener = $('open-bag');
  const market = $('print-market');
  const request = $('bag-request');
  const products = new Map();
  for (const entry of $('print-list').content.children) {
    const { key, src, prices } = entry.dataset;
    products.set(key, { key, src, title: entry.textContent, ...JSON.parse(prices) });
  }
  const sizes = { A6: '10.5 × 14.8', A5: '14.8 × 21', A4: '21 × 29.7', A3: '29.7 × 42',
    A2: '42 × 59.4', A1: '59.4 × 84.1', '4″ × 4″': '10.16 × 10.16', '6″ × 6″': '15.24 × 15.24' };
  const storageKey = 'pravan.printBag.v1';
  let region = 'IN', items = [], product, size, quantity;
  const price = (key, format, destination = region) => products.get(key)?.[destination]?.[format];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.region === 'INT') region = 'INT';
    if (Array.isArray(saved?.items)) items = saved.items.filter(line =>
      line && Number.isFinite(price(line.key, line.size)) && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 99);
  } catch { /* Private browsing may block storage. */ }
  const money = value => region === 'IN' ? '₹' + value.toLocaleString('en-IN') : '$' + value.toLocaleString('en-US') + ' USD';
  const whatsapp = text => 'https://wa.me/919535344822?text=' + encodeURIComponent(text);
  const email = (subject, text) => 'mailto:pravanop@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  const lineTotal = line => price(line.key, line.size) * line.qty;
  const subtotal = () => money(items.reduce((sum, line) => sum + lineTotal(line), 0));
  function save() {
    const count = items.reduce((n, line) => n + line.qty, 0);
    opener.querySelector('span').textContent = count;
    opener.setAttribute('aria-label', 'Open print bag, ' + count + ' items');
    try { localStorage.setItem(storageKey, JSON.stringify({ region, items })); } catch {}
  }
  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  for (const panel of [detail, bag]) {
    panel.querySelector('.print-close').onclick = () => panel.close();
    panel.onclick = event => {
      if (event.target !== panel) return;
      const box = panel.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) panel.close();
    };
  }
  function updateDetails() {
    const available = Boolean(size);
    detail.querySelector(".print-step").parentElement.hidden = !available;
    $("print-sizes").hidden = !available;
    if (!available) {
      $("print-measure").textContent = "Unavailable in this region";
      $("print-price").textContent = "";
      $("ask-wa").href = whatsapp("Hi Pravan! I have a question about " + product.title);
      $("ask-email").href = email("Print enquiry", "Hi Pravan! I have a question about " + product.title);
      return;
    }
    const amount = money(price(product.key, size));
    $('print-measure').textContent = sizes[size] + ' cm';
    $('print-price').textContent = amount;
    for (const button of $('print-sizes').children) button.setAttribute('aria-pressed', button.textContent === size);
    const step = detail.querySelector('.print-step');
    step.querySelector('output').textContent = quantity;
    step.firstElementChild.disabled = quantity <= 1;
    const existing = items.find(line => line.key === product.key && line.size === size)?.qty || 0;
    step.lastElementChild.disabled = quantity + existing >= 99;
    $('print-add').disabled = quantity + existing > 99;
    $('print-add').textContent = existing === 99 ? '99 in bag' : 'Add to bag';
    const text = 'Hi Pravan! I have a question about ' + product.title + ' (' + size + ', unframed, ' + amount + ' each).';
    $('ask-wa').href = whatsapp(text);
    $('ask-email').href = email('Print enquiry — ' + product.title, text);
  }
  function showSizes() {
    market.value = region;
    const formats = Object.keys(product[region]);
    if (!formats.includes(size)) size = formats[0];
    $('print-sizes').replaceChildren(...formats.map(format => {
      const button = element('button', format);
      button.onclick = () => { size = format; quantity = 1; updateDetails(); };
      return button;
    }));
    quantity = 1;
    updateDetails();
  }
  market.onchange = () => {
    const next = market.value;
    const missing = items.filter(line => !price(line.key, line.size, next));
    if (missing.length) {
      const names = missing.map(line => products.get(line.key).title + ' ' + line.size).join(', ');
      if (!confirm(names + ' unavailable for this destination. Remove these sizes and update bag prices?')) {
        market.value = region;
        return;
      }
      items = items.filter(line => !missing.includes(line));
    }
    region = next;
    request.reset();
    save();
    showSizes();
  };
  detail.querySelector('.print-step button:first-child').onclick = () => { quantity--; updateDetails(); };
  detail.querySelector('.print-step button:last-child').onclick = () => { quantity++; updateDetails(); };
  $('print-add').onclick = () => {
    const line = items.find(item => item.key === product.key && item.size === size);
    if (line) line.qty += quantity;
    else items.push({ key: product.key, size, qty: quantity });
    save();
    detail.close();
    openBag();
  };

  // Keep the gallery's original full-screen viewer available from the preview.
  for (const frame of document.querySelectorAll('.piece .frame')) {
    const image = frame.querySelector('img');
    const work = [...products.values()].find(item => item.src === image.getAttribute('src'));
    if (!work) continue;
    const plaque = frame.parentElement.querySelector('figcaption');
    const link = element('button', 'View print details  ↗', 'print-link');
    plaque.append(link);
    frame.setAttribute('aria-label', 'View print details for ' + work.title);
    function openDetails() {
      product = work;
      size = null;
      const preview = $('print-preview').querySelector('img');
      preview.src = image.src;
      preview.alt = image.alt;
      $('print-series').textContent = plaque.querySelector('span').textContent;
      $('print-title').textContent = work.title;
      $('print-caption').textContent = plaque.querySelector('p').textContent;
      $('print-material').textContent = 'Unframed ' + (work.material || 'art print') + (work.edition ? ' · Edition of ' + work.edition : '');
      $('print-preview').onclick = () => {
        detail.close();
        openLightbox(frame);
      };
      showSizes();
      detail.showModal();
      detail.scrollTop = 0;
    }
    link.onclick = openDetails;
    frame.addEventListener('click', event => {
      event.preventDefault();
      openDetails();
    }, true);
  }

  function renderBag() {
    $('bag-region').textContent = region === 'IN' ? 'India / INR' : 'International / USD';
    $('bag-country').hidden = request.elements.country.disabled = region === 'IN';
    request.hidden = !items.length;
    $('bag-total').textContent = subtotal();
    const list = $('bag-items');
    list.replaceChildren();
    if (!items.length) list.append(element('p', 'Your bag is empty.'));
    for (const line of items) {
      const work = products.get(line.key);
      const row = element('article');
      const thumb = element('img');
      thumb.src = work.src;
      thumb.alt = '';
      const info = element('div');
      const change = element('div', undefined, 'print-step');
      const amount = element('strong', money(lineTotal(line)));
      const minus = element('button', '−');
      const plus = element('button', '+');
      const count = element('output', line.qty);
      minus.disabled = line.qty === 1;
      plus.disabled = line.qty >= 99;
      for (const button of [minus, plus]) {
        button.setAttribute('aria-label', (button === minus ? 'Decrease ' : 'Increase ') + work.title + ' quantity');
        button.onclick = () => {
          line.qty += button === minus ? -1 : 1;
          count.textContent = line.qty;
          minus.disabled = line.qty === 1;
          plus.disabled = line.qty >= 99;
          amount.textContent = money(lineTotal(line));
          $('bag-total').textContent = subtotal();
          save();
        };
      }
      change.append(minus, count, plus);
      const remove = element('button', 'Remove', 'print-link');
      remove.onclick = () => { items = items.filter(item => item !== line); save(); renderBag(); };
      info.append(element('strong', work.title), element('div', line.size + ' · ' + money(price(line.key, line.size)) + ' each'), change);
      const end = element('div');
      end.append(amount, remove);
      row.append(thumb, info, end);
      list.append(row);
    }
  }
  function openBag() {
    renderBag();
    bag.showModal();
    bag.scrollTop = 0;
  }
  opener.onclick = openBag;
  opener.hidden = false;
  $('bag-back').onclick = () => bag.close();
  request.onsubmit = event => {
    event.preventDefault();
    const { city, country, postal } = request.elements;
    const locationText = [city.value.trim(), postal.value.trim(), region === 'IN' ? 'India' : country.value.trim()].filter(Boolean).join(', ');
    const message = [
      'Hi Pravan! I’d like to request these unframed prints:', '',
      ...items.map(line => products.get(line.key).title + ' — ' + line.size + ' × ' + line.qty + ' — ' + money(lineTotal(line))),
      '', 'Subtotal before shipping: ' + subtotal(), 'Delivery: ' + locationText, '',
      'Could you confirm availability, shipping and the final amount before payment?'
    ].join('\n');
    if (event.submitter?.value === 'email') window.location.href = email('Print order request', message);
    else window.open(whatsapp(message), '_blank', 'noopener,noreferrer');
  };
  save();
})();
