(() => {
  const cfg = window.DK_CONFIG, menu = window.DK_MENU, track = window.DK_TRACK;
  const $ = id => document.getElementById(id);
  const naira = n => '\u20A6' + Number(n).toLocaleString('en-NG');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = id => menu.find(d => d.id === id);
  // Everything is added as text, never as HTML, so typed-in code can't run.
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in n ? n[k] = v : n.setAttribute(k, v);
    n.append(...kids);
    return n;
  }

  const tell = (type, data) => document.dispatchEvent(new CustomEvent('dk', { detail: { type, data } })); // motion.js listens

  // A dish without a photo shows the logo sticker, like a closed pack.
  const plate = (d, alt = '') => el('img', { className: d.cut ? 'plate cut' : d.photo ? 'plate' : 'plate seal', src: d.photo || 'assets/logo.svg', alt: d.photo ? alt : '', draggable: false });
  const priceText = d => d.soldOut ? 'Sold out' : d.price == null ? 'Price on WhatsApp' : naira(d.price);

  // Dishes with the same "set" share one card. Everything else is a set of one.
  const setOf = d => d.set || d.id, family = d => menu.filter(x => setOf(x) === setOf(d));
  const leads = () => menu.filter((d, i) => menu.findIndex(x => setOf(x) === setOf(d)) === i);
  const cardFor = d => { // what the card says: the dish itself, or its set when there is something to choose
    const all = family(d), open = all.filter(x => !x.soldOut), first = all[0]; if (all.length < 2) return { ...d, soldOut: !!d.soldOut, tag: priceText(d) };
    const from = open.length && open.every(x => x.price != null) ? Math.min(...open.map(x => x.price)) : null, same = open.every(x => x.price === from);
    return { ...first, name: d.set, photo: first.cover && !first.photoV ? first.cover : first.photo, choices: all.length, soldOut: !open.length, price: from, tag: !open.length ? 'Sold out' : from == null ? 'Price on WhatsApp' : same ? naira(from) : 'From ' + naira(from) };
  };

  /* ---------- menu ---------- */
  const reveal = 'IntersectionObserver' in window && !calm.matches
    ? new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); reveal.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  const wait = (n, i = 0) => { if (reveal) { n.classList.add('wait'); n.style.setProperty('--i', i); reveal.observe(n); } };
  const rows = new Map(); let motion = false;
  function drawMenu() {
    leads().forEach((lead, i) => {
      const key = setOf(lead), d = cardFor(lead); let li = rows.get(key); const fresh = !li;
      if (fresh) {
        li = el('li', {}, el('button', { type: 'button', className: 'card', onclick: () => { const all = menu.filter(x => setOf(x) === key); if (all.length) openDish(all.find(x => !x.soldOut) || all[0]); } },
          el('span', { className: 'card-pic' }, plate(d), el('span', { className: 'plus' })), el('span'), el('span', { className: 'card-text' }, el('strong'), el('span', { className: 'about' }))));
        rows.set(key, li); li.firstChild.dataset.id = d.id;
      }
      const card = li.firstChild, burst = card.children[1], pic = card.querySelector('.plate'), next = plate(d);
      if (pic.src !== next.src || pic.className !== next.className) pic.replaceWith(next);
      burst.className = d.price == null || d.soldOut ? 'burst words' : 'burst'; burst.textContent = d.tag; burst.classList.toggle('from', d.tag.startsWith('From'));
      const say = card.querySelector('.card-text').dataset; if (d.choices) say.choices = d.choices + ' to choose from'; else delete say.choices;
      card.querySelector('strong').textContent = d.name; card.querySelector('.about').textContent = d.about;
      if (d.soldOut) card.dataset.off = '1'; else delete card.dataset.off;
      li.dataset.kind = d.drink ? 'drink' : 'food';
      const show = $('dishes').dataset.show || 'all'; li.hidden = show !== 'all' && li.dataset.kind !== show;
      if (fresh && !motion) wait(li, i % 3);
      if ($('dishes').children[i] !== li) $('dishes').insertBefore(li, $('dishes').children[i] || null);
      if (fresh && motion) tell('card', card);
    });
    [...rows].forEach(([id, li]) => { if (!menu.some(d => setOf(d) === id)) { li.remove(); rows.delete(id); } });
  }
  drawMenu(); motion = true;
  const tabs = [...$('tabs').querySelectorAll('[data-show]')];
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(b => b.setAttribute('aria-pressed', String(b === t)));
    let n = 0;
    [...$('dishes').children].forEach(li => {
      li.hidden = t.dataset.show !== 'all' && li.dataset.kind !== t.dataset.show;
      li.classList.remove('wait', 'in');
      if (!li.hidden && !calm.matches) li.animate([{ opacity: 0, transform: 'translateY(26px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 45 * n++, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    });
    $('dishes').dataset.show = t.dataset.show;
  }));
  // The star dish on the front page. If it leaves the menu, its buttons lead to the menu instead.
  const star = () => byId('loaded-awara');
  const openStar = () => { const d = star(); if (d) openDish(d); else $('menu').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); };
  function drawStar() { const d = star(); $('hero-price').hidden = !d || d.price == null || !!d.soldOut; if (d) { $('hero-price').textContent = priceText(d); $('hero-price').setAttribute('aria-label', `Order ${d.name.toLowerCase()}, ${priceText(d)}`); } }
  drawStar();
  ['hero-order', 'hero-price', 'game-order'].forEach(id => $(id).addEventListener('click', openStar));

  /* ---------- moving parts ---------- */
  const drawTicker = () => { $('ticker').replaceChildren(); for (let k = 0; k < 2; k++) $('ticker').append(el('p', {}, ...leads().map(d => el('span', { textContent: cardFor(d).name })))); };
  drawTicker();
  document.querySelectorAll('#said-list li, .how li').forEach(n => wait(n, n.matches('li') ? [...n.parentNode.children].indexOf(n) : 0));

  // Load it yourself: each tap adds the next ingredient. motion.js animates it and answers with "poured"; without motion the photo just changes.
  const build = $('build'), stage = $('stage'), steps = [...$('steps').querySelectorAll('button')], LAST = steps.length, next = $('load-next'), all = $('load-all');
  let got = 0, full = false;
  function mark(n, landed) { // n ingredients are in, the last one still falling unless it has landed
    full = landed && n === LAST; stage.dataset.n = build.dataset.step = n; build.classList.toggle('full', full); $('sticker').classList.toggle('on', full);
    steps.forEach((b, i) => { b.classList.toggle('done', i < n); if (i === n - 1) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    next.textContent = full ? 'Order this bowl' : got === LAST ? 'Loading' : 'Add ' + steps[got].textContent.trim().toLowerCase();
    all.textContent = full ? 'Start again' : 'Load it all';
  }
  function load(to, from) {
    got = to;
    if (calm.matches) { $('stage-bowl').src = `photos/load-${to}.webp`; mark(to, true); }
    else { mark(to > 0 ? Math.max(1, Math.min(to, +stage.dataset.n)) : 0, false); tell('pour', { to, from }); }
  }
  document.addEventListener('dk', e => { if (e.detail.type === 'poured') mark(e.detail.data.n, e.detail.data.landed); });
  next.addEventListener('click', () => { if (full) openStar(); else if (got < LAST) load(got + 1); });
  all.addEventListener('click', () => load(full ? 0 : LAST));
  stage.addEventListener('click', () => { if (got < LAST) load(got + 1); });
  steps.forEach((b, i) => b.addEventListener('click', () => { if (i < got) load(i + 1, i); else load(i + 1); })); // one already in is poured again
  mark(0, false);

  // Clips play only while they are on screen, and never by themselves on data saver.
  const lowData = navigator.connection && navigator.connection.saveData;
  const clips = [...document.querySelectorAll('.clip')];
  const run = c => { const v = c.firstElementChild; v.muted = true; const p = v.play(); if (p) p.catch(() => {}); };
  clips.forEach(c => {
    const v = c.firstElementChild;
    v.addEventListener('play', () => c.classList.add('on')); v.addEventListener('pause', () => c.classList.remove('on'));
    c.addEventListener('click', () => { c.dataset.held = v.paused ? '' : '1'; v.paused ? run(c) : v.pause(); });
  });
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(list => list.forEach(x => {
      const c = x.target;
      if (!x.isIntersecting) c.firstElementChild.pause();
      else if (!calm.matches && !lowData && !c.dataset.held) run(c);
    }), { threshold: .5 });
    clips.forEach(c => near.observe(c));
  }

  /* ---------- order storage: prices always come from the menu, never from what was saved ---------- */
  let cart = [];
  try {
    const saved = JSON.parse(localStorage.getItem('dk_order'));
    if (Array.isArray(saved)) cart = saved.map(l => clean(l)).filter(Boolean);
  } catch { /* start empty */ }
  function clean(l) {
    const d = l && byId(l.id);
    if (!d || d.soldOut) return null;
    const qty = Math.min(50, Math.max(1, Math.floor(Number(l.qty)) || 1));
    return { id: d.id, qty, pepper: d.pepper && ['No pepper', 'Mild', 'Hot'].includes(l.pepper) ? l.pepper : '',
      extras: (d.extras || []).filter(x => Array.isArray(l.extras) && l.extras.includes(x.id)).map(x => x.id) };
  }
  const extrasOf = l => (byId(l.id).extras || []).filter(x => l.extras.includes(x.id));
  const unit = l => byId(l.id).price + extrasOf(l).reduce((a, x) => a + x.price, 0);
  const priced = l => byId(l.id).price != null;
  const cost = l => priced(l) ? naira(unit(l) * l.qty) : 'Price on WhatsApp';
  const allPriced = () => cart.every(priced);
  const total = () => cart.filter(priced).reduce((a, l) => a + unit(l) * l.qty, 0);
  const count = () => cart.reduce((a, l) => a + l.qty, 0);
  const sauced = l => typeof (menu.find(d => d.id === l.id) || {}).pepper === 'string'; // its pepper level is about the sauce
  const detail = l => [l.pepper && sauced(l) ? `${l.pepper === 'No pepper' ? 'No pepper in the' : l.pepper} sauce` : l.pepper, ...extrasOf(l).map(x => x.name)].filter(Boolean).join(', ');
  function save() {
    try { localStorage.setItem('dk_order', JSON.stringify(cart)); } catch { /* private mode */ }
    $('tray-count').textContent = count();
    $('bar').hidden = !count();
    $('bar-count').textContent = count() + (count() === 1 ? ' item' : ' items');
    $('bar-total').textContent = allPriced() ? naira(total()) : '';
    document.body.classList.toggle('has-bar', count() > 0);
    drawOrder();
  }

  /* ---------- dish window ---------- */
  let current = null, qty = 1;
  const shut = () => window.DK_LIVE.open === false;
  function openDish(d) {
    qty = 1; showDish(d); drawKinds();
    document.querySelector('input[name=pepper][value=Mild]').checked = true;
    drawAdd();
    $('dish').showModal();
    tell('open', d);
    track.event('dish_view', d.id);
  }
  function showDish(d) {
    current = d;
    $('dish-plate').replaceChildren(plate(d, d.name));
    $('dish-name').textContent = d.name;
    $('dish-about').textContent = d.about;
    $('pepper').hidden = !d.pepper; $('pepper').querySelector('legend').textContent = typeof d.pepper === 'string' ? d.pepper : 'Pepper';
    $('extras').hidden = !(d.extras && d.extras.length);
    $('extras-list').replaceChildren(...(d.extras || []).map(x => el('label', { className: 'extra' },
      el('input', { type: 'checkbox', value: x.id, onchange: drawAdd }), el('span', { textContent: x.name }), el('span', { textContent: '+' + naira(x.price) }))));
  }
  // With or without sausage, which drink: one picture button for each dish of the set.
  function drawKinds() {
    const all = family(current); $('kinds').hidden = all.length < 2;
    $('kinds-list').replaceChildren(...(all.length < 2 ? [] : all.map(d => el('label', { className: 'kind' },
      el('input', { type: 'radio', name: 'kind', value: d.id, checked: d === current, disabled: !!d.soldOut && d !== current, onchange: () => pickKind(d) }),
      el('span', {}, plate(d), el('b', { textContent: d.pick || d.name }), el('small', { textContent: d.soldOut ? 'Sold out' : priceText(d) }))))));
  }
  function pickKind(d) { if (!byId(d.id)) return; showDish(d); drawAdd(); tell('kind', d); track.event('dish_view', d.id); }
  const chosen = () => clean({ id: current.id, qty, pepper: current.pepper ? document.querySelector('input[name=pepper]:checked').value : '',
    extras: [...$('extras-list').querySelectorAll('input:checked')].map(i => i.value) });
  function drawAdd() {
    $('qty').textContent = qty;
    $('add').disabled = !!current.soldOut || shut();
    $('add').textContent = current.soldOut ? 'Sold out' : shut() ? 'Not taking orders now' : current.price == null ? 'Add to my order' : 'Add for ' + naira(unit(chosen()) * qty);
  }
  $('less').addEventListener('click', () => { qty = Math.max(1, qty - 1); drawAdd(); tell('qty', { d: current, n: -1 }); });
  $('more').addEventListener('click', () => { qty = Math.min(50, qty + 1); drawAdd(); tell('qty', { d: current, n: 1 }); });
  $('add').addEventListener('click', () => {
    const l = chosen(); if (!l || shut()) return;
    const same = cart.find(c => c.id === l.id && c.pepper === l.pepper && c.extras.join() === l.extras.join());
    if (same) same.qty = Math.min(50, same.qty + l.qty); else cart.push(l);
    const start = $('dish-plate').getBoundingClientRect(), d = current;
    $('dish').close(); save(); fly(d, start, l);
    toast(d.name + ' added to your order');
    track.event('add_to_cart', d.id);
  });
  function fly(d, from, l) { // order.js packs it into the bag
    const goal = getComputedStyle($('bar')).display !== 'none' ? $('bar') : $('open-tray');
    if (!calm.matches && from.width) tell('pack', { d, from, goal, qty: l.qty, hot: l.pepper === 'Hot' });
  }

  /* ---------- order window and WhatsApp ---------- */
  function drawOrder() {
    $('order-empty').hidden = cart.length > 0;
    $('checkout').hidden = !cart.length;
    $('total').textContent = allPriced() ? naira(total()) : 'We tell you on WhatsApp';
    $('total').classList.toggle('words', !allPriced());
    $('lines').replaceChildren(...cart.map((l, i) => {
      const name = byId(l.id).name;
      const change = n => { const spot = $('lines').children[i].getBoundingClientRect(); l.qty += n; if (l.qty < 1) cart.splice(i, 1); if (l.qty > 50) l.qty = 50; save(); tell('change', { d: byId(l.id), n, i, gone: l.qty < 1, spot }); const b = $('lines').children[i]; (b ? b.querySelectorAll('button')[n > 0 ? 1 : 0] : $('order').querySelector('.close')).focus(); };
      return el('li', {}, el('div', { className: 'line-plate' }, plate(byId(l.id))),
        el('div', { className: 'line-text' }, el('strong', { textContent: name }), el('span', { textContent: detail(l) }), el('span', { textContent: cost(l) })),
        el('div', { className: 'qty' }, el('button', { type: 'button', textContent: '\u2212', 'aria-label': 'One less ' + name, onclick: () => change(-1) }), el('output', { textContent: l.qty }),
          el('button', { type: 'button', textContent: '+', 'aria-label': 'One more ' + name, onclick: () => change(1) })));
    }));
  }
  function showOrder(sent) { $('order-edit').hidden = sent; $('order-sent').hidden = !sent; }
  function openOrder() { if (window.DK_LIVE.check) window.DK_LIVE.check(); showOrder(false); $('order').showModal(); tell('cart'); track.event('cart_open'); if (cart.length) track.event('checkout_open'); }
  $('open-tray').addEventListener('click', openOrder);
  $('bar').addEventListener('click', openOrder);

  const number = /^\d{8,15}$/.test(cfg.whatsapp) ? cfg.whatsapp : '';
  $('no-number').hidden = !!number;
  function whatsapp(text) {
    el('a', { href: 'https://wa.me/' + number + '?text=' + encodeURIComponent(text), target: '_blank', rel: 'noopener noreferrer' }).click();
  }
  const way = () => document.querySelector('input[name=way]:checked').value;
  document.querySelectorAll('input[name=way]').forEach(r => r.addEventListener('change', () => {
    const del = way() === 'delivery';
    $('c-address-field').hidden = $('fee').hidden = !del; $('c-address').required = del;
  }));
  const days = cfg.days || [];
  $('days').hidden = !days.length;
  $('day-list').replaceChildren(...days.map((d, i) => el('label', {}, el('input', { type: 'radio', name: 'day', value: d, defaultChecked: !i }), el('span', { textContent: d }))));
  const day = () => (document.querySelector('input[name=day]:checked') || {}).value || '';
  function newCode() {
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    return 'DK-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => abc[b % abc.length]).join('');
  }
  // 0803 123 4567, 803 123 4567, +234 803... and foreign numbers all become plain international digits.
  function phoneOf(v) {
    const plus = /^\s*(\+|00)/.test(v), n = v.replace(/\D/g, '').replace(/^00/, '');
    if (/^234[789]\d{9}$/.test(n)) return n;
    if (/^2340[789]\d{9}$/.test(n)) return '234' + n.slice(4);
    if (!plus && /^0[789]\d{9}$/.test(n)) return '234' + n.slice(1);
    if (!plus && /^[789]\d{9}$/.test(n)) return '234' + n;
    return plus && !n.startsWith('234') && /^[1-9]\d{7,14}$/.test(n) ? n : '';
  }
  const checkPhone = () => $('c-phone').setCustomValidity($('c-phone').value.trim() && !phoneOf($('c-phone').value) ? 'Please check this number, for example 0803 123 4567' : '');
  $('c-phone').addEventListener('input', checkPhone);
  // The customer's details stay on their own device, so next time the form is already filled in.
  function fillMe() {
    let me = null; try { me = JSON.parse(localStorage.getItem('dk_me')); } catch { /* none */ }
    const has = !!me && typeof me === 'object';
    if (has) [['c-name', me.name], ['c-phone', me.phone], ['c-address', me.address]].forEach(([id, v]) => { if (typeof v === 'string' && !$(id).value) $(id).value = v.slice(0, $(id).maxLength); });
    checkPhone(); $('kept').hidden = !has;
  }
  $('forget').addEventListener('click', () => { try { localStorage.removeItem('dk_me'); } catch { /* ignore */ } ['c-name', 'c-phone', 'c-address'].forEach(i => { $(i).value = ''; $(i).dispatchEvent(new Event('change', { bubbles: true })); }); $('kept').hidden = true; $('c-name').focus(); });
  fillMe();
  let last = null; // the same order opened twice keeps its code, so it is counted once
  const oneLine = v => v.replace(/\s+/g, ' ').trim();
  $('checkout').addEventListener('submit', e => {
    e.preventDefault(); if (shut()) return;
    const name = oneLine($('c-name').value), address = oneLine($('c-address').value), note = oneLine($('c-note').value);
    if (!name) { $('c-name').value = ''; $('c-name').reportValidity(); return; }
    if (way() === 'delivery' && !address) { $('c-address').value = ''; $('c-address').reportValidity(); return; }
    checkPhone(); const phone = phoneOf($('c-phone').value); if (!phone) { $('c-phone').reportValidity(); return; }
    try { localStorage.setItem('dk_me', JSON.stringify({ name, phone: $('c-phone').value.trim(), address: address || (JSON.parse(localStorage.getItem('dk_me')) || {}).address || '' })); } catch { /* private mode */ }
    const fingerprint = JSON.stringify([cart, way(), day(), name, phone]);
    const fresh = !last || last.fingerprint !== fingerprint;
    const code = fresh ? newCode() : last.code;
    const text = ["Hello Dalwa's Kitchen, I'd like to order:", '',
      ...cart.map(l => `${l.qty} x ${byId(l.id).name}${detail(l) ? ' (' + detail(l) + ')' : ''}${priced(l) ? ': ' + cost(l) : ''}`), '',
      allPriced() ? `Total: ${naira(total())}${way() === 'delivery' ? ' + delivery' : ''}` : 'Please tell me the price.', ...(day() ? [`Day: ${day()}`] : []), `Name: ${name}`, `Phone: +${phone}`,
      way() === 'delivery' ? `Deliver to: ${address}` : 'I will pick it up', ...(note ? [`Note: ${note}`] : []), `Order code: ${code}`].join('\n');
    last = { fingerprint, code, text };
    whatsapp(text);
    if (fresh) track.order({ code, total: total(), way: way(), day: day(), name, phone, items: cart.map(l => ({ id: l.id, qty: l.qty, ...(l.pepper ? { pepper: l.pepper } : {}) })) });
    $('sent-code').textContent = code;
    showOrder(true); $('sent-title').focus(); tell('sent', { text, way: way() });
  });
  $('again').addEventListener('click', () => whatsapp(last.text));
  $('back').addEventListener('click', () => showOrder(false));
  $('done').addEventListener('click', () => { tell('done', way()); cart = []; last = null; $('checkout').reset(); fillMe(); $('c-address-field').hidden = $('fee').hidden = false; $('c-address').required = true; save(); $('order').close(); toast('Thank you. We will reply on WhatsApp.'); });
  $('chat').addEventListener('click', () => { track.event('whatsapp_chat'); whatsapp("Hello Dalwa's Kitchen, I have a question."); });

  /* ---------- small things ---------- */
  let hush;
  function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(hush); hush = setTimeout(() => $('toast').classList.remove('on'), 2600); }
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  [['Where', cfg.address], ['When', cfg.openingHours], ['Delivery', cfg.deliveryAreas], ['WhatsApp or call', number && '+' + number]].forEach(([k, v]) =>
    $('visit-info').append(el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v || 'Ask us on WhatsApp' }))));
  const privacy = () => { $('privacy').textContent = track.isOn() ? "Don't count my visits" : 'Visit counting is off for you. Turn on'; };
  $('privacy').addEventListener('click', () => { track.toggle(); privacy(); }); privacy();

  save();

  /* ---------- open or closed, and menu changes made in the dashboard ---------- */
  let was = null;
  function drawOpen() {
    const { open, notice } = window.DK_LIVE, closed = open === false, text = notice || 'You can still look at the menu. Please check back soon.';
    $('sign').hidden = open === null; $('sign').classList.toggle('closed', closed); $('sign-word').textContent = closed ? 'Closed' : 'Open';
    $('sign-say').textContent = closed ? 'Not taking orders right now.' + (notice ? ' ' + notice : '') : 'Taking orders now.' + (notice ? ' ' + notice : '');
    ['menu-shut', 'order-shut'].forEach(i => { $(i).hidden = !closed; $(i).replaceChildren(el('strong', { textContent: "We're not taking orders right now" }), el('span', { textContent: text })); });
    $('send').disabled = closed; document.body.classList.toggle('shut', closed);
    if (was !== null && open !== null && was !== open) { toast(closed ? 'We have stopped taking orders for now' : 'We are taking orders now'); tell('sign', open); }
    if (open !== null) was = open;
  }
  drawOpen();
  window.DK_LIVE.changed = () => {
    const before = cart.length; cart = cart.map(clean).filter(Boolean);
    drawMenu(); drawStar(); drawTicker(); save(); drawOpen();
    if (cart.length < before) toast('Some food in your order is no longer available');
    if ($('dish').open) { if (byId(current.id)) { drawKinds(); drawAdd(); } else $('dish').close(); }
  };
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
