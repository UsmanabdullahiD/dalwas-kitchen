// The bag, the rider, the checkout street and the WhatsApp chat. Ordering works without this file.
(() => {
  const { burst, boing, shake, buzz, middle, calm, clamp, rand } = window.DK_MOTION;
  const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)];
  const make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const pop = 'cubic-bezier(.3,1.6,.5,1)', soft = 'cubic-bezier(.3,.7,.2,1)';
  const newBag = () => $('bag-art').content.firstElementChild.cloneNode(true);

  /* ---------- add to order: a bag pops up, the food drops in, it is folded, stamped and flies away ---------- */
  function pack({ d, from, goal, qty, hot }) {
    if (calm) return;
    const bag = newBag(), inside = bag.querySelector('.bag-in'), w = Math.min(210, innerWidth * .46), x = innerWidth / 2 - w / 2, y = Math.min(innerHeight - w * 1.2 - 90, innerHeight * .46);
    Object.assign(bag.style, { width: w + 'px', left: x + 'px', top: y + 'px' }); bag.classList.add('packing'); document.body.append(bag);
    const pic = document.createElement('img'); pic.src = d.photo || 'assets/logo.svg'; pic.alt = '';
    const many = Math.min(3, qty), drop = 300 + many * 130;
    bag.animate([{ transform: `translateY(${innerHeight - y}px) rotate(-16deg)` }, { transform: 'none' }], { duration: 420, easing: pop, fill: 'backwards' });
    for (let i = 0; i < many; i++) {
      const p = pic.cloneNode(); inside.append(p); const size = w * .6, cx = x + w / 2, cy = y + w * .62, sx = from.left + from.width / 2 - cx, sy = from.top + from.height / 2 - cy, k = from.width / size;
      p.animate([{ transform: `translate(${sx}px,${sy}px) scale(${k})`, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translate(${(i - 1) * 14}px,${-w * 1.25}px) rotate(${i % 2 ? 150 : -150}deg) scale(1)`, offset: .55, easing: 'cubic-bezier(.6,0,.9,.6)' }, { transform: `translate(${(i - (many - 1) / 2) * 16}px,${w * .06}px) rotate(${i % 2 ? 200 : -200}deg) scale(.94)` }], { duration: 640, delay: i * 130, fill: 'both' });
      setTimeout(() => { boing(bag, 1.07); buzz(18); if (hot) burst(cx, y + 20, ['chilli', 'flame'], 5, { speed: 260, up: 480 }); }, 620 + i * 130);
    }
    const fold = bag.querySelector('.fold'), seal = bag.querySelector('.seal-in');
    fold.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 170, delay: drop + 380, fill: 'both', easing: 'ease-in' });
    seal.animate([{ opacity: 0, transform: 'scale(3) rotate(-60deg)' }, { opacity: 1, transform: 'none' }], { duration: 230, delay: drop + 560, fill: 'both', easing: 'cubic-bezier(.5,0,.8,.5)' });
    setTimeout(() => { shake(bag, .8); burst(x + w / 2, y + w * .85, ['#6b1a1d', '#d3a261', '#fbf5ea'], 14, { speed: 420, up: 200, life: .8 }); buzz(35); }, drop + 790);
    setTimeout(() => {
      const [gx, gy] = middle(goal), dx = gx - x - w / 2, dy = gy - y - w * .6;
      bag.animate([{ transform: 'none' }, { transform: `translateY(18px) scale(1.12,.86)`, offset: .2 }, { transform: `translate(${dx * .45}px,${Math.min(dy, 0) * .6 - 110}px) rotate(${dx < 0 ? -190 : 190}deg) scale(.6)`, offset: .6 }, { transform: `translate(${dx}px,${dy}px) rotate(${dx < 0 ? -360 : 360}deg) scale(.1)` }], { duration: 760, easing: 'cubic-bezier(.4,0,.4,1)' })
        .onfinish = () => { bag.remove(); document.dispatchEvent(new CustomEvent('dk', { detail: { type: 'landed', data: { d, goal } } })); all('.bag-icon').forEach(b => { b.classList.remove('hop-in'); void b.getBoundingClientRect(); b.classList.add('hop-in'); }); };
    }, drop + 980);
    setTimeout(() => bag.remove(), drop + 2600);
  }

  /* ---------- the bag on top of the order shows what is inside ---------- */
  const topBag = newBag(); $('bag-top').append(topBag);
  const refill = () => topBag.querySelector('.bag-in').replaceChildren(...all('#lines .line-plate img').slice(0, 3).map(i => { const n = i.cloneNode(); n.className = ''; n.alt = ''; return n; }));

  /* ---------- the total counts up and down ---------- */
  let was = 0, rolling = 0;
  const money = () => Number($('total').textContent.replace(/[^\d]/g, '')) || 0;
  function roll() {
    cancelAnimationFrame(rolling); const end = $('total').textContent, to = money(), from = was; was = to;
    if (calm || !to || !from || to === from) return;
    const t0 = performance.now(), step = now => {
      const q = clamp((now - t0) / 480, 0, 1), e = 1 - (1 - q) ** 3; $('total').textContent = q < 1 ? '\u20A6' + Math.round(from + (to - from) * e).toLocaleString('en-NG') : end; if (q < 1) rolling = requestAnimationFrame(step);
    };
    rolling = requestAnimationFrame(step);
  }

  /* ---------- the street in the order window ---------- */
  const trip = $('trip'), say = $('trip-say'), name = $('c-name'), phone = $('c-phone'), address = $('c-address');
  const picked = q => (document.querySelector(q) || {}).value || '';
  const tick = () => all('#checkout .field input').forEach(i => i.closest('.field').classList.toggle('fine', i.value.trim() !== '' && i.checkValidity()));
  let far = -1, stop = 0, mode = '';
  function ride(ms = 1100) { if (calm) return; trip.classList.add('moving'); clearTimeout(stop); stop = setTimeout(() => trip.classList.remove('moving'), ms); }
  function street() {
    const way = picked('input[name=way]:checked'), day = picked('input[name=day]:checked'), who = name.value.trim(), tel = phone.value.trim() !== '' && phone.checkValidity(), where = address.value.trim(), go = way === 'pickup' ? (who ? .5 : 0) + (tel ? .5 : 0) : (who ? .25 : 0) + (tel ? .25 : 0) + (where ? .5 : 0);
    trip.dataset.way = way; trip.style.setProperty('--go', go); trip.style.setProperty('--sun', all('input[name=day]').findIndex(i => i.checked) > 0 ? 1 : 0);
    trip.classList.toggle('there', go === 1);
    const first = who.split(/\s+/)[0].slice(0, 18), on = day ? ` on ${day}` : '';
    const text = way === 'pickup' ? (who && tel ? `See you${on}, ${first}` : who ? `Hi ${first}, what is your WhatsApp number?` : `Pick it up from our kitchen${on}`) : where && who && tel ? `Next stop: ${where.length > 42 ? where.slice(0, 40).trim() + '\u2026' : where}` : who && !tel ? `Hi ${first}, what is your WhatsApp number?` : who ? `Hi ${first}, where should the rider go?` : where ? 'Good. And your name?' : 'Your rider is ready. Who is it for?';
    if (say.textContent !== text) say.textContent = text;
    if (go !== far || way !== mode) { ride(); if (go === 1 && far !== 1 && $('order').open) { const [x, y] = middle(trip); setTimeout(() => burst(x + trip.offsetWidth * .3, y, ['#d3a261', '#fbf5ea', '#0b7a4b', 'parsley'], 14, { speed: 360, up: 380, big: .8 }), 900); buzz(20); } far = go; mode = way; }
    $('send').classList.toggle('ready', go === 1);
  }
  let typing = 0; // screen readers hear the line once the typing stops
  [name, phone, address].forEach(i => { i.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(street, 350); }); i.addEventListener('change', street); });
  all('input[name=way],input[name=day]').forEach(r => r.addEventListener('change', () => { street(); ride(1300); const s = r.parentNode.querySelector('svg'); if (s && !calm) s.animate(r.value === 'delivery' ? [{ translate: '-34px 0' }, { translate: '6px 0' }, { translate: '0 0' }] : [{ translate: '0 -16px' }, { translate: '0 3px' }, { translate: '0 0' }], { duration: 480, easing: soft }); }));
  $('checkout').addEventListener('invalid', e => { shake(e.target.closest('.field') || e.target, .9); shake(trip.querySelector('.rider'), .6); buzz([20, 30, 20]); }, true);
  all('#checkout .field input').forEach(i => i.addEventListener('change', () => { const f = i.closest('.field'), ok = i.value.trim() !== '' && i.checkValidity(); if (ok && !f.classList.contains('fine')) boing(i, 1.02); f.classList.toggle('fine', ok); }));
  trip.addEventListener('click', () => { ride(900); const r = trip.querySelector(trip.dataset.way === 'pickup' ? '.walker' : '.rider'); if (!calm) r.animate([{ translate: '0 0' }, { translate: '0 -26px', rotate: '-9deg' }, { translate: '0 0' }], { duration: 460, easing: 'ease-out' }); buzz(15); });

  /* ---------- WhatsApp: the order types itself into the chat ---------- */
  let line = 0;
  function chat(text) {
    const b = $('bubble'), rows = text.split('\n'); clearTimeout(line); b.replaceChildren(); $('chat-show').classList.remove('typed');
    const add = i => { if (i >= rows.length) { $('chat-show').classList.add('typed'); return; } const s = make('span'); s.textContent = rows[i] || '\u00A0'; b.append(s); const body = b.parentNode; body.scrollTop = body.scrollHeight; line = setTimeout(() => add(i + 1), calm ? 0 : rows[i] ? 130 : 40); };
    line = setTimeout(() => add(0), calm ? 0 : 500);
  }
  let sentText = '';
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sentText && $('order').open && !$('order-sent').hidden) { chat(sentText); boing($('done'), 1.05); } });

  /* ---------- the finish: the rider races across the screen ---------- */
  function finish(way) {
    if (calm) return;
    const f = make('div', 'finish'), who = trip.querySelector(way === 'pickup' ? '.walker' : '.rider').cloneNode(true), road = make('i', 'tar'); f.setAttribute('aria-hidden', 'true'); f.dataset.way = way; f.append(road, who); document.body.append(f);
    const W = innerWidth, ms = way === 'pickup' ? 3000 : 2100;
    who.animate(way === 'pickup' ? [{ transform: 'translateX(-90px)' }, { transform: `translateX(${W + 40}px)` }] : [{ transform: 'translateX(-240px)' }, { transform: `translateX(${W * .42}px) rotate(-14deg)`, offset: .5 }, { transform: `translateX(${W + 160}px)` }], { duration: ms, easing: way === 'pickup' ? 'linear' : 'cubic-bezier(.4,.1,.7,1)', fill: 'both' });
    const trail = setInterval(() => { const r = who.getBoundingClientRect(); if (r.right > 0 && r.left < W) burst(r.left + 12, r.bottom - 24, ['parsley', 'awara', 'sausage', '#d3a261', '#fbf5ea'], 4, { speed: 240, up: 420, life: 1 }); }, 130);
    buzz([30, 60, 30, 60, 90]); setTimeout(() => { clearInterval(trail); f.classList.add('gone'); setTimeout(() => f.remove(), 450); }, ms);
  }

  const on = {
    pack,
    cart() { tick(); was = money(); refill(); far = -1; street(); if (!calm) { topBag.animate([{ transform: 'translateY(-60px) rotate(-22deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 160, easing: pop, fill: 'backwards' }); trip.classList.add('enter'); void trip.offsetWidth; requestAnimationFrame(() => trip.classList.remove('enter')); ride(1500); } },
    change({ n, gone, spot }) { roll(); refill(); boing(topBag, n > 0 ? 1.16 : .88); const b = spot; if (gone) burst(b.left + 40, b.top + b.height / 2, ['#6b1a1d', '#d3a261', '#e9d3ae'], 18, { speed: 420, up: 160, life: .8 }); },
    sent({ text }) { sentText = text; chat(text); },
    done(way) { sentText = ''; finish(way); setTimeout(() => { tick(); street(); }, 0); }
  };
  document.addEventListener('dk', e => on[e.detail.type] && on[e.detail.type](e.detail.data));
  street();

  /* ---------- the hanging sign: the logo swings when you scroll ---------- */
  const sign = document.querySelector('.brand img'), top = document.querySelector('.top'); let a = 0, v = 0, y0 = scrollY, swinging = 0, t0 = 0;
  const slim = () => top.classList.toggle('slim', scrollY > 90); slim();
  function swing(now) {
    const d = clamp((now - t0) / 1000, 0, .033); t0 = now; const s = scrollY; v += clamp((s - y0) * 5, -260, 260) * d * 9; y0 = s; v += (-a * 90 - v * 3.2) * d; a = clamp(a + v * d, -34, 34); sign.style.rotate = a + 'deg';
    swinging = Math.abs(a) > .15 || Math.abs(v) > 2 ? requestAnimationFrame(swing) : 0; if (!swinging) { a = v = 0; sign.style.rotate = ''; }
  }
  const push = f => { if (calm) return; if (f) v += f; if (!swinging) { t0 = performance.now(); swinging = requestAnimationFrame(swing); } };
  addEventListener('scroll', () => { slim(); push(); }, { passive: true }); sign.parentNode.addEventListener('pointerenter', () => push(210)); setTimeout(() => push(260), 2300);

  /* ---------- the same street at the bottom of the page: the rider follows your scroll ---------- */
  const road = trip.cloneNode(true); road.removeAttribute('id'); road.className = 'scene street there'; road.dataset.way = 'delivery'; road.querySelector('.walker').remove(); $('visit').append(road);
  const rider = road.querySelector('.rider'), tiles = [road.querySelector('.far'), road.querySelector('.near')]; let near = false, due = 0, px = 0, still = 0;
  function cruise() {
    due = 0; const b = road.getBoundingClientRect(), q = clamp((innerHeight - b.top) / Math.max(1, Math.min(innerHeight, b.height + document.querySelector('footer').offsetHeight)), 0, 1), x = (.02 + q * .8) * (b.width - rider.clientWidth), back = x < px - .5;
    if (Math.abs(x - px) > .5) { road.classList.toggle('back', back); road.classList.add('moving'); clearTimeout(still); still = setTimeout(() => road.classList.remove('moving'), 260); } px = x;
    rider.style.translate = x + 'px 0'; tiles.forEach((t, i) => { t.style.translate = -x * (i ? .35 : .15) + 'px 0'; });
  }
  const ask = () => { if (near && !due) due = requestAnimationFrame(cruise); };
  if (!calm) { new IntersectionObserver(l => { near = l[0].isIntersecting; ask(); }, { rootMargin: '60px' }).observe(road); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); }
  road.addEventListener('click', e => { if (!calm) rider.querySelector('.bob').animate([{ translate: '0 0' }, { translate: '0 -34px', rotate: '-12deg' }, { translate: '0 0' }], { duration: 520, easing: 'ease-out' }); burst(e.clientX, e.clientY, ['parsley', 'awara', 'sausage', '#d3a261'], 12, { speed: 480, up: 420 }); buzz(15); });
})();
