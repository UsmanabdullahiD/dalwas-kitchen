(() => {
  const cfg = window.DK_CONFIG, $ = id => document.getElementById(id);
  const url = String(cfg.supabaseUrl || '').replace(/\/+$/, ''), key = String(cfg.supabaseKey || '');
  const ready = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key && !key.startsWith('sb_secret_');
  const naira = n => '\u20A6' + Number(n).toLocaleString('en-NG');
  const num = n => Number(n).toLocaleString('en-NG');
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '0%';
  const dish = id => (foodList.find(d => d.id === id) || { name: id }).name;
  let foodList = window.DK_LIVE.merge([]); // every dish, also hidden ones
  const time = s => s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + (s % 60) + 's';
  const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
  const dayName = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  // Text only, never HTML, so nothing a visitor sends can run here.
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in n ? n[k] = v : n.setAttribute(k, v);
    n.append(...kids); return n;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let session = null, days = 7, sample = false, request = 0;
  // Logged in until the tab closes, or until Log out if "Keep me logged in" was ticked.
  let store = sessionStorage;
  try { if (localStorage.getItem('dk_admin')) store = localStorage; session = JSON.parse(store.getItem('dk_admin')); } catch { /* not logged in */ }
  function show(id) { ['setup', 'login', 'dash'].forEach(x => { $(x).hidden = x !== id; }); $('refresh').hidden = id !== 'dash'; $('settings').hidden = id !== 'dash' || sample; document.body.classList.toggle('in', id === 'dash'); }
  function setSession(s) {
    session = s && { token: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 };
    if (session) store.setItem('dk_admin', JSON.stringify(session)); else { sessionStorage.removeItem('dk_admin'); localStorage.removeItem('dk_admin'); }
  }
  async function api(path, body, token, method = 'POST') {
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    let r;
    try { r = await fetch(url + path, { method, headers, body: JSON.stringify(body || {}) }); }
    catch { throw new Error("Can't reach the database. Check your internet. If the database has been unused for a week, open supabase.com and restore it."); }
    const data = await r.json().catch(() => null);
    if (!r.ok) throw Object.assign(new Error((data && (data.msg || data.message || data.error_description)) || 'Something went wrong (' + r.status + ')'), { status: r.status, code: data && data.code });
    return data;
  }
  let renewing = null;
  async function token() {
    if (session && Date.now() > session.until - 60e3) {
      renewing = renewing || api('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh }).then(setSession).finally(() => { renewing = null; });
      await renewing;
    }
    return session.token;
  }
  function out() {
    setSession(null); shop = info = null; infoDrawn = ''; seen = null; drawn = ''; document.title = title; $('settings-box').close(); $('toast').hidden = true;
    ['waiting', 'orders', 'people', 'recent', 'cook', 'best', 'sale-total', 'sale-total-n', 'sale-parts', 'tiles', 'alert', 'menu-list'].forEach(i => $(i).replaceChildren()); $('alert').hidden = true;
    show('login');
  }

  $('login-form').addEventListener('submit', async e => {
    e.preventDefault(); $('login-error').textContent = '';
    const b = e.submitter; if (b) b.disabled = true;
    try {
      store = $('stay').checked ? localStorage : sessionStorage;
      setSession(await api('/auth/v1/token?grant_type=password', { email: $('email').value.trim(), password: $('password').value }));
      $('password').value = '';
      if (localStorage.getItem('dk_owner') === null) localStorage.setItem('dk_owner', '1');
      show('dash'); load();
    } catch (x) { $('login-error').textContent = x.status === 400 ? 'Wrong email or password.' : x.message; }
    if (b) b.disabled = false;
  });
  $('logout').addEventListener('click', async () => { try { await api('/auth/v1/logout', {}, await token()); } catch { /* log out here anyway */ } out(); });
  $('settings').addEventListener('click', () => { $('owner').checked = localStorage.getItem('dk_owner') === '1'; $('sound').checked = localStorage.getItem('dk_sound') !== '0'; $('settings-box').showModal(); });
  $('owner').addEventListener('change', e => localStorage.setItem('dk_owner', e.target.checked ? '1' : '0'));
  $('pw-form').addEventListener('submit', async e => {
    e.preventDefault();
    try { await api('/auth/v1/user', { password: $('new-pw').value }, await token(), 'PUT'); $('new-pw').value = ''; $('pw-msg').textContent = 'Password changed.'; }
    catch (x) { $('pw-msg').textContent = x.message; }
  });

  async function load(quiet) {
    const mine = ++request;
    [...$('range').children].forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.days === days)));
    document.querySelectorAll('.period').forEach(n => { n.textContent = days === 1 ? 'day so far' : `last ${days} days`; });
    if (sample) { useInfo(sampleInfo); useShop(sampleShop()); return draw(fake(days)); }
    if (quiet !== true) $('updated').textContent = 'Loading';
    try {
      const t = await token(), [money, data, info] = await Promise.all([api('/rest/v1/rpc/shop', {}, t), api('/rest/v1/rpc/dashboard', { p_days: days }, t), api('/rest/v1/rpc/shop_info', {}, t)]);
      if (mine !== request) return;
      $('dash-error').textContent = ''; useInfo(info); useShop(money); draw(data);
      $('updated').textContent = 'Updated ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    } catch (x) {
      if (mine !== request) return;
      $('updated').textContent = '';
      if (x.status === 401 || (x.status === 400 && /refresh/i.test(x.message))) { out(); $('login-error').textContent = 'Please log in again.'; return; }
      $('dash-error').textContent = x.code === '42501' ? "This login doesn't have access to the dashboard. Run supabase/setup.sql with this email." : x.message;
    }
  }
  $('range').addEventListener('click', e => { if (e.target.dataset.days) { days = +e.target.dataset.days; load(); } });
  $('refresh').addEventListener('click', load);
  // Look for new orders by itself while the dashboard is on screen.
  setInterval(() => { if (!sample && session && !busy && !$('dash').hidden && document.visibilityState === 'visible') load(true); }, 25000);
  document.addEventListener('visibilitychange', () => { if (!sample && session && !busy && !$('dash').hidden && document.visibilityState === 'visible') load(true); });

  /* ---------- pages ---------- */
  function go(tab) {
    [...$('tabs').children].forEach(b => { const on = b.dataset.tab === tab; on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('page-' + b.dataset.tab).hidden = !on; });
    scrollTo(0, 0);
  }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
  go('home');

  /* ---------- orders, money and customers ---------- */
  const title = document.title, plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
  let shop = null, drawn = '', seen = null, busy = false, orderView = 'sent', peopleView = 'regular', bestView = 'recent';
  const first = o => (o.name || '').split(' ')[0];
  const nice = p => p.startsWith('234') && p.length === 13 ? `0${p.slice(3, 6)} ${p.slice(6, 9)} ${p.slice(9)}` : '+' + p;
  const foods = o => o.items.map(i => `${i.qty} x ${dish(i.id)}`).join(', ');
  const cash = o => o.total ? naira(o.total) : 'Price not set';
  function ago(t) { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? plural(Math.floor(m / 60), 'hour') + ' ago' : plural(Math.floor(m / 1440), 'day') + ' ago'; }
  function weekday(d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  const from = s => ({ direct: 'Direct or unknown', instagram: 'Instagram', tiktok: 'TikTok', whatsapp: 'WhatsApp', facebook: 'Facebook', google: 'Google' })[s] || s;
  function chat(phone, text) { el('a', { href: 'https://wa.me/' + phone + (text ? '?text=' + encodeURIComponent(text) : ''), target: '_blank', rel: 'noopener noreferrer' }).click(); }
  const paidText = o => `Hello ${first(o) || 'there'}, Dalwa's Kitchen here. We have received your payment${o.total ? ' of ' + naira(o.total) : ''} for order ${o.code} (${foods(o)}). Thank you!`;
  const thanks = c => `Hello ${first(c) || 'there'}, Dalwa's Kitchen here. You have ordered from us ${c.orders} times. Thank you for being one of our regulars! We have a little something for you on your next order.`;

  let hush = 0;
  function toast(text, ...buttons) {
    clearTimeout(hush); $('toast').replaceChildren(el('span', { textContent: text }), ...buttons.map(([t, f]) => el('button', { type: 'button', textContent: t, onclick: () => { $('toast').hidden = true; f(); } })));
    $('toast').hidden = false; hush = setTimeout(() => { $('toast').hidden = true; }, 9000);
  }
  // Changes one order. Money is only counted while the order is approved.
  async function setStatus(o, status, total, card) {
    if (busy) return false; busy = true;
    const before = { status: o.status, total: o.total }; if (card) card.classList.add('wait');
    try {
      if (sample) { const s = samples.find(x => x.code === o.code); if (/confirmed|delivered/.test(status)) s.paid_at = s.paid_at || new Date().toISOString(); else if (status === 'sent') s.paid_at = null; s.status = status; if (total != null) s.total = total; }
      else await api('/rest/v1/rpc/set_order_status', { p_code: o.code, p_status: status, p_total: total == null ? null : total }, await token());
      $('dash-error').textContent = '';
      if (card && !calm) { card.classList.add(status === 'cancelled' ? 'leave-no' : 'leave-yes'); await new Promise(r => setTimeout(r, 260)); }
      const now = { ...o, status, total: total == null ? o.total : total }, undo = ['Undo', () => setStatus(now, before.status, before.total)];
      if (status === 'confirmed' && before.status !== 'delivered') toast(`${now.total ? naira(now.total) + ' added to your sales' : 'Approved'}`, ...(o.phone ? [['Tell them', () => chat(o.phone, paidText(now))]] : []), undo);
      else toast({ cancelled: 'Marked not paid', delivered: o.fulfilment === 'pickup' ? 'Marked picked up' : 'Marked delivered', sent: 'Moved back to waiting', confirmed: 'Approved' }[status], undo);
      if (navigator.vibrate && !calm) navigator.vibrate(20);
      busy = false; await load(true); return true;
    } catch (x) { if (card) card.classList.remove('wait'); $('dash-error').textContent = 'That did not save. ' + x.message; $('dash-error').scrollIntoView({ block: 'center' }); return false; }
    finally { busy = false; }
  }
  const approve = (o, card) => o.total ? setStatus(o, 'confirmed', null, card) : askAmount(o);

  let asking = null;
  const digits = v => Number(v.replace(/[^\d]/g, '')) || 0;
  const commas = i => i.addEventListener('input', () => { const n = digits(i.value); i.value = n ? num(n) : ''; });
  commas($('amount')); commas($('add-total'));
  function askAmount(o) { asking = o; $('amount-about').textContent = `${o.name || o.code}: ${foods(o)}`; $('amount').value = o.total ? num(o.total) : ''; $('amount-error').textContent = ''; $('amount-box').showModal(); $('amount').select(); }
  $('amount-form').addEventListener('submit', async e => {
    e.preventDefault(); const n = digits($('amount').value);
    if (n < 1 || n > 1e7) { $('amount-error').textContent = 'Enter an amount between 1 and 10,000,000.'; return; }
    $('amount-box').close(); await setStatus(asking, 'confirmed', n);
  });
  document.querySelectorAll('.shut').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

  const button = (cls, text, onclick) => el('button', { type: 'button', className: cls, textContent: text, onclick });
  const LABEL = { sent: 'Waiting', confirmed: 'Paid', delivered: 'Delivered', cancelled: 'Not paid' };
  function orderCard(o) {
    const card = el('article', { className: 'card ' + o.status }), pick = o.fulfilment === 'pickup', paid = o.times;
    const tag = !o.phone ? null : o.status === 'sent' ? (paid ? el('span', { className: 'tag gold', textContent: `Ordered ${paid === 1 ? 'once' : paid + ' times'} before` }) : el('span', { className: 'tag', textContent: 'New customer' })) : paid > 1 ? el('span', { className: 'tag gold', textContent: plural(paid, 'order') + ' so far' }) : null;
    card.append(el('header', {}, el('div', {}, el('h3', { textContent: o.name || 'No name' }), el('p', { textContent: `${o.code} · ${ago(o.created_at)}` })), el('strong', { className: 'cost', textContent: cash(o) })),
      el('p', { className: 'tags' }, ...(o.status !== 'sent' ? [el('span', { className: 'tag s-' + o.status, textContent: o.status === 'delivered' && pick ? 'Picked up' : LABEL[o.status] })] : []), ...(tag ? [tag] : []), el('span', { className: 'tag', textContent: pick ? 'Pickup' : 'Delivery' }), ...(o.ready_on ? [el('span', { className: 'tag', textContent: weekday(o.ready_on) })] : [])),
      el('ul', {}, ...o.items.map(i => el('li', { textContent: `${i.qty} x ${dish(i.id)}${i.pepper ? ', ' + i.pepper.toLowerCase() : ''}` }))));
    const wa = o.phone ? button('wa', 'WhatsApp', () => chat(o.phone)) : null;
    if (wa) wa.setAttribute('aria-label', `Open WhatsApp chat with ${o.name || 'customer'}, ${nice(o.phone)}`);
    if (o.status === 'sent') card.append(el('div', { className: 'acts' }, button('yes', o.total ? 'Approve ' + naira(o.total) : 'Approve', () => approve(o, card)), button('no', 'Not paid', () => setStatus(o, 'cancelled', null, card)), ...(wa ? [wa] : [])), button('small', 'They paid a different amount', () => askAmount(o)));
    else if (o.status === 'confirmed') card.append(el('div', { className: 'acts' }, button('yes', pick ? 'Mark picked up' : 'Mark delivered', () => setStatus(o, 'delivered', null, card)), ...(wa ? [wa] : [])), button('small', 'Move back to waiting', () => setStatus(o, 'sent', null, card)));
    else card.append(el('div', { className: 'acts' }, ...(o.status === 'cancelled' ? [button('yes', 'They paid, approve', () => approve(o, card))] : []), ...(wa ? [wa] : [])));
    return card;
  }
  function chips(id, list, on, pickIt) { $(id).replaceChildren(...list.map(([v, t]) => { const b = button('', t, () => { pickIt(v); render(); }); b.setAttribute('aria-pressed', String(v === on)); return b; })); }
  const match = (q, o) => { const t = q.trim().toLowerCase(), d = t.replace(/\D/g, '').replace(/^0/, ''); return !t || (o.name || '').toLowerCase().includes(t) || (o.code || '').toLowerCase().includes(t) || (/^[\d\s+()-]+$/.test(t) && d.length > 2 && (o.phone || '').includes(d)); };

  let shown = 0, rolling = 0;
  function rollTo(n) {
    cancelAnimationFrame(rolling); const from = shown, node = $('sale-total'); shown = n;
    if (calm || from === n) { node.textContent = naira(n); return; }
    const t0 = performance.now(), step = t => { const q = Math.min(1, Math.max(0, (t - t0) / 800)), e = 1 - (1 - q) ** 3; node.textContent = naira(Math.round(from + (n - from) * e)); if (q < 1) rolling = requestAnimationFrame(step); };
    rolling = requestAnimationFrame(step); if (n > from) { node.classList.remove('up'); void node.offsetWidth; node.classList.add('up'); }
  }
  function useShop(d) {
    const waiting = d.orders.filter(o => o.status === 'sent'), codes = waiting.map(o => o.code), fresh = seen ? codes.filter(c => !seen.has(c)) : [];
    seen = new Set([...(seen || []), ...codes]);
    const same = JSON.stringify(d); shop = d;
    if (fresh.length) { ding(); const o = waiting.find(x => x.code === fresh[0]); toast(fresh.length === 1 ? `New order from ${o.name || o.code}, ${cash(o)}` : `${fresh.length} new orders`, ['See it', () => { go('home'); $('waiting').scrollIntoView({ block: 'start' }); }]); }
    document.title = d.waiting.n ? `(${d.waiting.n}) ${title}` : title;
    $('dot').hidden = !d.waiting.n; $('dot').textContent = d.waiting.n > 99 ? '99+' : d.waiting.n; $('dot').setAttribute('aria-label', d.waiting.n + ' waiting');
    if (same !== drawn) { drawn = same; render(); } else drawAlert();
  }
  function drawAlert() {
    const w = shop.waiting; $('alert').hidden = !w.n; if (!w.n) return;
    $('alert').replaceChildren(el('strong', { textContent: plural(w.n, 'order') + ' waiting for approval' }), el('span', { textContent: `${w.money ? naira(w.money) + ' to check. ' : ''}Oldest came ${ago(w.oldest)}.` }));
  }
  $('alert').addEventListener('click', () => $('waiting').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }));
  function render() {
    if (!shop) return;
    const d = shop, s = d.sales; rollTo(s.total); drawAlert();
    $('sale-total-n').textContent = plural(s.total_n, 'approved order');
    $('sale-parts').replaceChildren(...[['Today', s.today, s.today_n], ['This week', s.week, s.week_n], ['This month', s.month, s.month_n]].map(([t, n, c]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: naira(n) }), el('small', { textContent: plural(c, 'order') }))));
    const waiting = d.orders.filter(o => o.status === 'sent');
    $('waiting').replaceChildren(...(waiting.length ? waiting.map(orderCard) : [none('Nothing to approve. New orders show up here by themselves.')]));
    // cooking list
    const byDay = new Map(); d.cook.forEach(k => { const key = k.day || ''; byDay.set(key, [...(byDay.get(key) || []), k]); });
    $('cook').replaceChildren(...(byDay.size ? [...byDay].map(([day, list]) => el('div', { className: 'cook' }, el('h3', { textContent: day ? weekday(day) : 'No day chosen' }), el('ul', {}, ...list.map(k => el('li', {}, el('b', { textContent: k.qty }), el('span', { textContent: dish(k.id) + (k.pepper ? ', ' + k.pepper.toLowerCase() : '') })))))) : [none('Nothing to cook yet. Approve an order and its food is added here.')]));
    columns('daily-sales', d.daily.map(x => [dayName(x.day), x.sales]), '', [dayName(d.daily[0].day), dayName(d.daily[d.daily.length - 1].day)], naira);
    // orders
    const count = v => d.orders.filter(o => o.status === v).length;
    chips('order-chips', [['sent', `Waiting ${count('sent')}`], ['confirmed', `Paid ${count('confirmed')}`], ['delivered', 'Delivered'], ['cancelled', 'Not paid'], ['all', 'All']], orderView, v => { orderView = v; });
    const q = $('find').value, found = d.orders.filter(o => (q.trim() || orderView === 'all' || o.status === orderView) && match(q, o));
    $('orders').replaceChildren(...(found.length ? found.map(orderCard) : [none(q.trim() ? 'No order matches that.' : 'No orders here yet.')]));
    // customers
    const regular = d.customers.filter(c => c.orders > 1);
    chips('people-chips', [['regular', `Regulars ${regular.length}`], ['all', `Everyone ${d.customers.length}`]], peopleView, v => { peopleView = v; });
    const w = $('find-people').value, group = (w.trim() || peopleView === 'all' ? d.customers : regular).filter(c => match(w, c));
    $('people').replaceChildren(...(group.length ? group.map(personCard) : [none(w.trim() ? 'No customer matches that.' : peopleView === 'regular' ? 'Nobody has two approved orders yet. They will appear here when they do.' : 'No customers yet.')]));
    // best sellers
    chips('best-chips', [['recent', 'Last 30 days'], ['qty', 'All time']], bestView, v => { bestView = v; });
    const best = d.best.filter(b => b[bestView]).sort((x, y) => y[bestView] - x[bestView]), top = Math.max(1, ...best.map(b => b[bestView]));
    $('best').replaceChildren(...(best.length ? best.map(b => { const i = el('i'); i.style.width = b[bestView] / top * 100 + '%'; return el('li', {}, el('span', { textContent: dish(b.id) }), el('b', { textContent: num(b[bestView]) + ' sold' }), i); }) : [none('No food sold in this time yet.')]));
  }
  ['find', 'find-people'].forEach(i => $(i).addEventListener('input', render));
  function personCard(c) {
    const card = el('article', { className: 'card person' }), name = c.name || 'No name';
    card.append(el('header', {}, el('span', { className: 'face', 'aria-hidden': 'true', textContent: name[0].toUpperCase() }), el('div', {}, el('h3', { textContent: name }), el('p', { textContent: nice(c.phone) }))),
      el('dl', {}, ...[['Orders', num(c.orders)], ['Spent', naira(c.spent)], ['Last order', ago(c.last_at)]].map(([t, v]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: v })))),
      ...(c.favourite ? [el('p', { textContent: 'Favourite: ' + dish(c.favourite) })] : []),
      el('div', { className: 'acts' }, ...(c.orders > 1 ? [button('yes', 'Reward', () => chat(c.phone, thanks(c)))] : []), button('wa', 'WhatsApp', () => chat(c.phone)), button('no', 'See orders', () => { $('find').value = c.phone; go('orders'); render(); })),
      button('small', 'Remove name and number', async () => {
        if (!confirm(`Remove ${name}'s name and number? Their past orders stay in your sales, but this can't be undone.`)) return;
        try { if (sample) samples.forEach(o => { if (o.phone === c.phone) o.name = o.phone = null; }); else await api('/rest/v1/rpc/forget_customer', { p_phone: c.phone }, await token()); await load(true); toast('Name and number removed'); } catch (x) { $('dash-error').textContent = x.message; scrollTo(0, 0); }
      }));
    return card;
  }

  /* ---------- open or closed ---------- */
  let info = null, infoDrawn = '';
  function useInfo(d) {
    info = d; const text = JSON.stringify(d); if (text === infoDrawn) return; infoDrawn = text;
    foodList = window.DK_LIVE.merge(d.dishes); drawn = ''; drawOpen(); drawList();
    if (!sample) foodList.filter(x => x.photoV && !x.photo).forEach(x => window.DK_LIVE.photo(x).then(drawList).catch(() => {}));
  }
  function drawOpen() {
    $('shop-box').classList.toggle('off', !info.open); $('open').setAttribute('aria-checked', String(info.open));
    $('open-title').textContent = info.open ? 'Taking orders' : 'Not taking orders';
    $('open-say').textContent = info.open ? 'Customers can order on the website.' : 'The website says you are closed, and nobody can order.';
    $('notice-form').hidden = info.open && !info.notice;
    if (document.activeElement !== $('notice')) $('notice').value = info.notice;
  }
  async function setShop(open, notice, said) {
    if (busy) return; busy = true; $('open').disabled = true;
    try { if (sample) Object.assign(sampleInfo, { open, notice }); else await api('/rest/v1/rpc/set_shop', { p_open: open, p_notice: notice }, await token()); $('dash-error').textContent = ''; useInfo({ ...info, open, notice }); toast(said); if (navigator.vibrate && !calm) navigator.vibrate(25); }
    catch (x) { $('dash-error').textContent = 'That did not save. ' + x.message; scrollTo(0, 0); }
    busy = false; $('open').disabled = false;
  }
  $('open').addEventListener('click', () => setShop(!info.open, info.notice, info.open ? 'Closed. Customers see it within a minute.' : 'Open. Customers can order now.'));
  $('notice-form').addEventListener('submit', e => { e.preventDefault(); $('notice').blur(); setShop(info.open, $('notice').value.trim(), $('notice').value.trim() ? 'Message saved' : 'Message removed'); });

  /* ---------- the food menu ---------- */
  const spice = d => d.pepper === true ? 'Pepper' : d.pepper || '';
  function drawList() {
    $('menu-list').replaceChildren(...foodList.map(d => {
      const state = d.hidden ? 'Hidden' : d.soldOut ? 'Sold out' : 'On the menu';
      return el('article', { className: 'card food' + (d.hidden || d.soldOut ? ' away' : '') }, el('header', {}, el('img', { src: d.photo || 'assets/logo.svg', alt: '', loading: 'lazy' }), el('div', {}, el('h3', { textContent: d.name }), el('p', { textContent: d.price == null ? 'Price on WhatsApp' : naira(d.price) }), el('span', { className: 'tag ' + (d.hidden || d.soldOut ? 's-cancelled' : 's-confirmed'), textContent: state }))),
        el('div', { className: 'acts' }, button('no', 'Edit', () => editDish(d)), d.hidden ? button('no', 'Put back', () => quick(d, { hidden: false }, d.name + ' is back on the menu')) : button('no', d.soldOut ? 'Back in stock' : 'Sold out', () => quick(d, { soldOut: !d.soldOut }, d.name + (d.soldOut ? ' is back in stock' : ' is marked sold out')))));
    }));
  }
  async function saveDish(d, photo) {
    const row = { p_id: d.id, p_name: d.name, p_about: d.about || '', p_price: d.price, p_drink: !!d.drink, p_pepper: spice(d), p_sold_out: !!d.soldOut, p_hidden: !!d.hidden, p_photo: photo };
    if (sample) {
      const old = sampleInfo.dishes.find(x => x.id === d.id), r = { id: d.id, name: d.name, about: d.about || '', price: d.price, drink: !!d.drink, pepper: spice(d), sold_out: !!d.soldOut, hidden: !!d.hidden, photo_v: photo ? Date.now() : photo === '' ? 0 : old ? old.photo_v : 0 };
      sampleInfo = { ...sampleInfo, dishes: old ? sampleInfo.dishes.map(x => x === old ? r : x) : [...sampleInfo.dishes, r] };
      const kept = foodList.find(x => x.id === d.id), pic = photo || (photo === null && kept && kept.photoV ? kept.photo : ''); useInfo(sampleInfo); if (pic) { foodList.find(x => x.id === d.id).photo = pic; drawList(); }
    } else { await api('/rest/v1/rpc/save_dish', row, await token()); useInfo(await api('/rest/v1/rpc/shop_info', {}, await token())); }
    render();
  }
  async function quick(d, change, said) {
    if (busy) return; busy = true;
    try { await saveDish({ ...d, ...change }, null); $('dash-error').textContent = ''; toast(said); } catch (x) { $('dash-error').textContent = 'That did not save. ' + x.message; scrollTo(0, 0); }
    busy = false;
  }
  let editing = null, picture = null; // picture: null keeps it, '' goes back to the original, otherwise the new one
  function editDish(d) {
    editing = d; picture = null; $('dish-title').textContent = d ? 'Edit food' : 'Add a new food'; $('dish-error').textContent = ''; $('d-file').value = '';
    const x = d || { name: '', about: '', price: null, photo: '' };
    $('d-photo').src = x.photo || 'assets/logo.svg'; $('d-reset').hidden = !x.photoV; $('d-name').value = x.name; $('d-about').value = x.about || ''; $('d-price').value = x.price == null ? '' : num(x.price);
    $('d-kind').value = x.drink ? 'drink' : 'food'; $('d-pepper').value = spice(x); $('d-sold').checked = !!x.soldOut; $('d-show').checked = !x.hidden;
    $('dish-box').showModal(); $('dish-box').scrollTop = 0;
  }
  commas($('d-price')); $('dish-new').addEventListener('click', () => editDish(null));
  $('d-reset').addEventListener('click', () => { picture = ''; $('d-photo').src = 'assets/logo.svg'; $('d-reset').hidden = true; $('d-file').value = ''; });
  // Pictures are cut square and made small here on the phone, so the website stays fast.
  $('d-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return; $('dish-error').textContent = '';
    try {
      const im = await createImageBitmap(f), side = Math.min(im.width, im.height), c = document.createElement('canvas'), out = Math.min(800, side); c.width = c.height = out;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out, out); g.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, out, out);
      let made = ''; for (let q = .82; q > .3; q -= .12) { made = c.toDataURL('image/webp', q); if (!made.startsWith('data:image/webp')) made = c.toDataURL('image/jpeg', q); if (made.length < 160000) break; }
      if (made.length > 390000) throw new Error('big');
      picture = made; $('d-photo').src = made; $('d-reset').hidden = false;
    } catch { $('dish-error').textContent = "That picture can't be used. Try a screenshot of it, or another photo."; e.target.value = ''; }
  });
  $('dish-form').addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return; const name = $('d-name').value.trim(), typed = $('d-price').value.trim(), price = typed ? digits(typed) : null, save = e.submitter;
    if (!name) { $('dish-error').textContent = 'Enter a name.'; return; } if (typed && (price < 1 || price > 1e6)) { $('dish-error').textContent = 'Enter a price between 1 and 1,000,000, or leave it empty.'; return; }
    let id = editing && editing.id;
    if (!id) { const root = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'food'; id = root; for (let n = 2; foodList.some(x => x.id === id); n++) id = `${root}-${n}`; }
    busy = true; if (save) save.disabled = true;
    try { await saveDish({ id, name, about: $('d-about').value.trim(), price, drink: $('d-kind').value === 'drink', pepper: $('d-pepper').value, soldOut: $('d-sold').checked, hidden: !$('d-show').checked }, picture); $('dish-box').close(); toast(editing ? 'Saved' : name + ' added to the menu'); }
    catch (x) { $('dish-error').textContent = 'That did not save. ' + x.message; }
    busy = false; if (save) save.disabled = false;
  });

  /* ---------- a paid order added by hand ---------- */
  const plates = {};
  const drawAdd = () => $('add-food').replaceChildren(...foodList.filter(m => !m.hidden).map(m => {
    const out = el('output', { textContent: '0' }), step = n => { plates[m.id] = Math.min(99, Math.max(0, (plates[m.id] || 0) + n)); out.textContent = plates[m.id]; const sum = foodList.reduce((a, x) => a + (plates[x.id] || 0) * (x.price || 0), 0); $('add-total').value = sum ? num(sum) : ''; };
    const less = button('', '\u2212', () => step(-1)), more = button('', '+', () => step(1)); less.setAttribute('aria-label', 'One less ' + m.name); more.setAttribute('aria-label', 'One more ' + m.name);
    return el('div', { className: 'step' }, el('span', { textContent: m.name }), less, out, more);
  }));
  $('add-open').addEventListener('click', () => { $('add-form').reset(); Object.keys(plates).forEach(k => delete plates[k]); drawAdd(); $('add-error').textContent = ''; $('add-box').showModal(); });
  function phoneOf(v) {
    const n = v.replace(/\D/g, '').replace(/^00/, '');
    if (/^0[789]\d{9}$/.test(n)) return '234' + n.slice(1); if (/^[789]\d{9}$/.test(n) && !/^\s*\+/.test(v)) return '234' + n;
    return /^234[789]\d{9}$/.test(n) || (/^\s*(\+|00)/.test(v) && !n.startsWith('234') && /^[1-9]\d{7,14}$/.test(n)) ? n : '';
  }
  $('add-form').addEventListener('submit', async e => {
    e.preventDefault(); const say = t => { $('add-error').textContent = t; }, items = Object.entries(plates).filter(x => x[1]).map(([id, qty]) => ({ id, qty })), total = digits($('add-total').value), typed = $('add-phone').value.trim(), phone = phoneOf(typed), name = $('add-name').value.trim();
    if (!name) return say("Enter the customer's name."); if (typed && !phone) return say('Check the number, for example 0803 123 4567.'); if (!items.length) return say('Add at least one food.'); if (total < 1 || total > 1e7) return say('Enter an amount between 1 and 10,000,000.');
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', code = 'DK-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => abc[b % abc.length]).join(''), save = e.submitter; if (save) save.disabled = true;
    try {
      if (sample) samples.unshift({ code, items, total, fulfilment: $('add-way').value, name, phone: phone || null, status: 'confirmed', ready_on: null, created_at: new Date().toISOString(), paid_at: new Date().toISOString() });
      else await api('/rest/v1/rpc/add_order', { p_code: code, p_items: items, p_total: total, p_fulfilment: $('add-way').value, p_name: name, p_phone: phone || null }, await token());
      $('add-box').close(); toast(naira(total) + ' added to your sales'); await load(true); scrollTo(0, 0);
    } catch (x) { say(x.message); }
    if (save) save.disabled = false;
  });

  /* ---------- a small bell for new orders ---------- */
  let audio = null;
  const wake = () => { try { audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch { /* no sound */ } };
  document.addEventListener('pointerdown', wake);
  function ding() {
    if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([60, 60, 60]);
    if (!audio || localStorage.getItem('dk_sound') === '0') return;
    [880, 1175].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .18; o.frequency.value = f; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .6); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .65); });
  }
  $('sound').addEventListener('change', e => { localStorage.setItem('dk_sound', e.target.checked ? '1' : '0'); if (e.target.checked) { wake(); ding(); } });

  /* ---------- drawing ---------- */
  const none = t => el('p', { className: 'none', textContent: t });
  function bars(id, rows, share) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    $(id).replaceChildren(...(rows.length ? rows.map(([name, n]) => {
      const i = el('i'); i.style.width = (n / max * 68) + '%';
      const b = el('b', { textContent: num(n) }); if (share) b.append(el('small', { textContent: ' ' + pct(n, share) }));
      return el('div', { className: 'row' }, el('span', { textContent: name }), el('div', { className: 'track' }, i, b));
    }) : [none('Nothing yet.')]));
  }
  function columns(id, rows, unit, axis, money) {
    const max = Math.max(0, ...rows.map(r => r[1]));
    if (!max) return $(id).replaceChildren(none('Nothing yet.'));
    $(id).replaceChildren(el('p', { className: 'peak', textContent: 'Highest: ' + (money || num)(max) }), el('div', { className: 'cols' }, ...rows.map(([name, n]) => {
      const i = el('i'); i.style.height = n / max * 100 + '%';
      const label = money ? `${name}: ${money(n)}` : `${name}: ${num(n)} ${n === 1 ? unit : unit + 's'}`, b = el('button', { type: 'button', 'aria-label': label }, i);
      const on = () => { const r = b.getBoundingClientRect(), t = $('tip'); t.textContent = label; t.hidden = false; const half = t.offsetWidth / 2 + 6; t.style.left = Math.min(innerWidth - half, Math.max(half, r.left + r.width / 2)) + 'px'; t.style.top = r.bottom - Math.max(4, r.height * n / max) + 'px'; };
      const off = () => { $('tip').hidden = true; };
      b.onpointerenter = b.onfocus = on; b.onpointerleave = b.onblur = off;
      return b;
    })), el('div', { className: 'axis' }, ...axis.map(t => el('span', { textContent: t }))));
  }
  function table(id, heads, rows, empty) {
    if (!rows.length) return $(id).replaceChildren(none(empty));
    const isNum = h => h[0] === '#';
    $(id).replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, ...heads.map(h => el('th', { className: isNum(h) ? 'n' : '', textContent: h.replace('#', '') })))),
      el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((c, i) => el('td', { className: isNum(heads[i]) ? 'n' : heads[i] === 'Food' ? 'wide' : '' }, c instanceof Node ? c : String(c))))))));
  }
  function draw(d) {
    const t = d.totals, f = d.funnel;
    $('tiles').replaceChildren(...[
      ['Visits', num(t.visits), num(t.visitors) + ' different people'],
      ['Came back', num(t.returning), 'people who visited before'],
      ['Typical stay', time(t.median_seconds), 'half stay longer than this'],
      ['Left quickly', num(t.left_quickly), pct(t.left_quickly, t.visits) + ' left within 10 seconds'],
      ['Stayed long', num(t.stayed_long), '3 minutes or more'],
      ['Orders', num(t.orders), num(t.bought) + ' approved']
    ].map(([a, b, c]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }), el('small', { textContent: c }))));
    bars('funnel', [['Visited', f.visited], ['Opened a dish', f.viewed], ['Added food', f.added], ['Opened checkout', f.checkout], ['Sent to WhatsApp', f.ordered], ['Bought', f.bought]], f.visited);
    bars('viewed', d.dishes.filter(x => x.views).slice(0, 8).map(x => [dish(x.id), x.views]));
    const ends = [dayName(d.daily[0].day), ...(d.daily.length > 1 ? [dayName(d.daily[d.daily.length - 1].day)] : [])];
    columns('daily-visits', d.daily.map(x => [dayName(x.day), x.visits]), 'visit', ends);
    columns('daily-orders', d.daily.map(x => [dayName(x.day), x.orders]), 'order', ends);
    bars('stay-bars', t.visits ? [['Under 10 seconds', d.stay.under10], ['10 to 30 seconds', d.stay.to30], ['30 to 60 seconds', d.stay.to60], ['1 to 3 minutes', d.stay.to180], ['Over 3 minutes', d.stay.over180]] : [], t.visits);
    const hour = h => (h % 12 || 12) + (h < 12 ? 'am' : 'pm');
    columns('hours', d.hours.map((n, h) => [hour(h), n]), 'visit', ['12am', '6am', '12pm', '6pm', '11pm']);
    bars('sources', d.sources.map(x => [from(x.name), x.visits]), t.visits);
    bars('devices', d.devices.map(x => [x.name[0].toUpperCase() + x.name.slice(1), x.visits]), t.visits);
    table('dishes', ['Dish', '#Opened', '#Added', '#Ordered', '#Opened then added'], d.dishes.map(x => [dish(x.id), num(x.views), num(x.adds), num(x.ordered), x.views ? pct(Math.min(x.adds, x.views), x.views) : '']), 'No dishes opened yet.');
    table('recent', ['Time', '#Stayed', 'Visitor', 'Device', 'From', '#Dishes opened', 'Got as far as'], d.recent.map(v => [when(v.started_at), time(v.active_seconds), v.returning_visitor ? 'Returning' : 'New', v.device, from(v.source), v.dishes,
      v.bought ? 'Bought' : v.ordered ? 'Sent to WhatsApp' : v.checkout ? 'Opened checkout' : v.added ? 'Added food' : v.dishes ? 'Looked at food' : v.active_seconds < 10 ? 'Left quickly' : 'Browsed']), 'No visits in this period.');
  }

  /* ---------- made-up numbers for the sample view only ---------- */
  function fake(n) {
    const wave = i => 26 + Math.round(12 * Math.sin(i * .9) + 7 * Math.sin(i * 2.3));
    const now = Date.now(), daily = Array.from({ length: n }, (_, i) => ({ day: new Date(now - (n - 1 - i) * 864e5).toISOString().slice(0, 10), visits: wave(i), orders: Math.max(0, Math.round(wave(i + 2) / 9)) }));
    const v = daily.reduce((a, d) => a + d.visits, 0), o = daily.reduce((a, d) => a + d.orders, 0), k = x => Math.round(v * x), ids = foodList.map(d => d.id);
    const stay = { under10: k(.22), to30: k(.2), to60: k(.19), to180: k(.25) }; stay.over180 = v - stay.under10 - stay.to30 - stay.to60 - stay.to180;
    const bought = Math.round(o * .75);
    return { daily, stay, totals: { visits: v, visitors: k(.8), returning: k(.17), median_seconds: 47, left_quickly: stay.under10, stayed_long: stay.over180, orders: o, bought, sales: bought * 2100 },
      funnel: { visited: v, viewed: k(.62), added: k(.3), checkout: k(.19), ordered: o, bought },
      dishes: ids.map((id, i) => ({ id, views: k(.31 - i * .035), adds: k(.13 - i * .015), ordered: Math.round(o * (.6 - i * .07)) })),
      hours: [2, 1, 0, 0, 0, 1, 3, 6, 9, 11, 14, 22, 31, 28, 19, 15, 17, 24, 33, 38, 30, 19, 10, 5],
      sources: [['instagram', .41], ['direct', .27], ['whatsapp', .2], ['tiktok', .12]].map(([name, x]) => ({ name, visits: k(x) })), devices: [['phone', .86], ['computer', .11], ['tablet', .03]].map(([name, x]) => ({ name, visits: k(x) })),
      recent: [[212, 4, 1, 1, 1], [6, 0, 0, 0, 0], [74, 3, 1, 0, 0], [31, 1, 0, 0, 0]].map(([s, x, a, c, r], i) => ({ started_at: new Date(now - i * 13 * 6e4).toISOString(), active_seconds: s, device: 'phone', source: i % 2 ? 'direct' : 'instagram', returning_visitor: i === 0, dishes: x, added: !!a, checkout: !!c, ordered: !!r, bought: false })) };
  }
  let sampleInfo = { open: true, notice: '', dishes: [] };
  const samples = (() => {
    const now = Date.now(), people = [['Ada Sample', '2348000000001'], ['Bello Sample', '2348000000002'], ['Chidi Sample', '2348000000003'], ['Dije Sample', '2348000000004'], ['Efe Sample', '2348000000005']];
    const price = id => (window.DK_MENU.find(d => d.id === id) || {}).price || 0, sat = new Date(now); sat.setUTCDate(sat.getUTCDate() + (6 - sat.getUTCDay() + 7) % 7);
    return [[0, 0, 'sent', 'loaded-awara:2:Hot', .2], [3, 1, 'sent', 'shawarma:1,iced-latte:1', 2], [1, 0, 'sent', 'awara-spicy-sauce:1:Mild,corn-dogs:1', 5], [0, 1, 'confirmed', 'loaded-awara:1:Mild,iced-latte-cream:2', 7], [2, 0, 'confirmed', 'shawarma-sausage:2,samosas:1', 28],
      [1, 0, 'delivered', 'loaded-awara:3:Hot', 74], [0, 0, 'delivered', 'corn-dogs:2,iced-latte:1', 170], [4, 1, 'cancelled', 'loaded-awara:1:Hot', 120], [2, 0, 'delivered', 'loaded-awara:1:Mild', 220], [0, 0, 'delivered', 'awara-spicy-sauce:2:Hot', 340], [1, 1, 'delivered', 'shawarma:2', 510]].map(([who, pick, status, food, hours], i) => {
      const items = food.split(',').map(x => { const [id, qty, pepper] = x.split(':'); return pepper ? { id, qty: +qty, pepper } : { id, qty: +qty }; }), at = new Date(now - hours * 36e5).toISOString();
      return { code: 'DK-SAMPL' + 'ABCDEFGHJKM'[i], items, total: items.reduce((a, x) => a + x.qty * price(x.id), 0), fulfilment: pick ? 'pickup' : 'delivery', status, name: people[who][0], phone: people[who][1], ready_on: hours < 72 ? sat.toISOString().slice(0, 10) : null, created_at: at, paid_at: /confirmed|delivered/.test(status) ? at : null };
    });
  })();
  function sampleShop() {
    const lagos = t => new Date(new Date(t).getTime() + 36e5).toISOString().slice(0, 10), today = lagos(Date.now()), monday = (() => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); })();
    const paid = samples.filter(o => /confirmed|delivered/.test(o.status)), sum = l => l.reduce((a, o) => a + o.total, 0), since = d => paid.filter(o => lagos(o.paid_at) >= d), wait = samples.filter(o => o.status === 'sent');
    const tally = (list, key) => { const t = {}; list.forEach(o => o.items.forEach(i => { const k = key(o, i); t[k] = (t[k] || 0) + i.qty; })); return Object.entries(t).sort((a, b) => b[1] - a[1]); };
    const sales = { total: sum(paid), total_n: paid.length }; [['today', today], ['week', monday], ['month', today.slice(0, 8) + '01']].forEach(([k, d]) => { sales[k] = sum(since(d)); sales[k + '_n'] = since(d).length; });
    const customers = [...new Set(samples.map(o => o.phone).filter(Boolean))].map(phone => { const all = samples.filter(o => o.phone === phone), p = all.filter(o => paid.includes(o)), fav = tally(p, (o, i) => i.id)[0]; return { phone, name: all[0].name, orders: p.length, spent: sum(p), waiting: all.length - p.length, last_at: all.map(o => o.created_at).sort().pop(), favourite: fav ? fav[0] : null }; }).sort((a, b) => b.orders - a.orders || b.spent - a.spent);
    const recent = Object.fromEntries(tally(since(lagos(Date.now() - 29 * 864e5)), (o, i) => i.id));
    return { sales, customers, waiting: { n: wait.length, money: sum(wait), oldest: wait.map(o => o.created_at).sort()[0] || null },
      daily: Array.from({ length: 14 }, (_, i) => { const day = lagos(Date.now() - (13 - i) * 864e5); return { day, sales: sum(paid.filter(o => lagos(o.paid_at) === day)) }; }),
      orders: samples.map(o => ({ ...o, times: (customers.find(c => c.phone === o.phone) || { orders: 0 }).orders })).sort((a, b) => a.created_at < b.created_at ? 1 : -1), best: tally(paid, (o, i) => i.id).map(([id, qty]) => ({ id, qty, recent: recent[id] || 0 })),
      cook: tally(samples.filter(o => o.status === 'confirmed'), (o, i) => [o.ready_on || '', i.id, i.pepper || ''].join('|')).map(([k, qty]) => { const [day, id, pepper] = k.split('|'); return { day: day || null, id, pepper: pepper || null, qty }; }) };
  }
  $('try').addEventListener('click', () => { sample = true; $('sample').hidden = false; show('dash'); load(); });

  if (!ready) show('setup'); else if (session) { show('dash'); load(); } else show('login');
})();
