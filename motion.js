// Everything that moves and reacts. The shop works without this file.
(() => {
  const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover:hover)').matches;
  const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const middle = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const buzz = p => { if (!calm && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(p); };

  /* ---------- food pieces: replace the pictures in photos/bits/ to change them ---------- */
  const names = ['parsley', 'corn-dog', 'coffee', 'samosa', 'sauce', 'dip', 'awara', 'awara-2', 'sausage', 'stick'], bits = {};
  names.concat('latte', 'beef').forEach(n => { const i = new Image(); i.src = `photos/bits/${n}.webp`; bits[n] = i; });
  const forDish = { 'loaded-awara': ['stick', 'sausage', 'parsley', 'beef', '#fbf5ea'], 'awara-spicy-sauce': ['awara', 'awara-2', 'sauce', 'chilli'], shawarma: ['parsley', '#c98a4b', '#d3a261'], 'shawarma-sausage': ['sausage', 'parsley', '#d3a261'],
    'corn-dogs': ['corn-dog', 'corn-dog', 'dip', '#d3a261'], samosas: ['samosa', 'parsley', 'dip'], 'iced-latte-cream': ['coffee', '#fbf5ea', '#6f4326'], 'iced-latte': ['latte', '#d9ab7c'], zobo: ['#7a0f3a', '#a5164f', '#d23c78'], ginger: ['#dca53c', '#f3cf72', '#c98a2b'], tamarind: ['#8c4a1e', '#c98a4b', '#5e2f10'] };

  /* ---------- one canvas draws every burst ---------- */
  const sky = make('canvas', 'sky'), g = sky.getContext('2d'); sky.setAttribute('aria-hidden', 'true');
  if ('popover' in sky) sky.popover = 'manual';
  document.body.append(sky);
  const onTop = () => { if ('popover' in sky) { if (sky.matches(':popover-open')) sky.hidePopover(); sky.showPopover(); } };
  let dpr = 1;
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); sky.width = innerWidth * dpr; sky.height = innerHeight * dpr; };
  size(); addEventListener('resize', size); onTop();
  const chilliShape = new Path2D('M-34-10C-22 22 14 34 40 14 12 18-6 4-16-16-22-22-34-20-34-10Z'), stem = new Path2D('M-27-17Q-30-30-19-34');
  const flame = new Path2D('M0 30C-22 30-24 8-12-6-8 2-4 2-3-4-4-16 2-26 8-32 8-18 24-8 22 10 21 24 12 30 0 30Z');
  function draw(c, what, w) {
    const im = bits[what];
    if (im) { if (im.naturalWidth) { const k = w / Math.max(im.naturalWidth, im.naturalHeight); c.drawImage(im, -im.naturalWidth * k / 2, -im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k); } return; }
    if (what === 'chilli') { c.scale(w / 80, w / 80); c.fillStyle = '#e0231f'; c.fill(chilliShape); c.strokeStyle = '#2f7a35'; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(stem); return; }
    if (what === 'flame') { c.scale(w / 60, w / 60); c.fillStyle = '#ff7a1a'; c.fill(flame); c.scale(.5, .5); c.translate(0, 26); c.fillStyle = '#ffd34d'; c.fill(flame); return; }
    if (what[0] !== '#') { c.font = w + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(what, 0, 0); return; }
    c.fillStyle = what; c.beginPath(); c.ellipse(0, 0, w / 2, w / 2.7, 0, 0, 7); c.fill();
  }
  let parts = [], ticking = 0, then = 0;
  function burst(x, y, what, n = 16, o = {}) {
    if (calm) return;
    const { speed = 620, up = 380, from = 0, to = Math.PI * 2, big = 1, gravity = 1500, life = 1.5, spread = 0 } = o;
    for (let i = 0; i < n && parts.length < 110; i++) {
      const w = pick(what), a = rand(from, to), v = rand(.3, 1) * speed, plain = w[0] === '#';
      parts.push({ w, x: x + rand(-spread, spread), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, r: rand(0, 6), s: rand(-7, 7), size: (plain ? rand(8, 20) : rand(38, 78)) * big, t: 0, life: life * rand(.7, 1.1), g: gravity });
    }
    if (!ticking) { then = performance.now(); ticking = requestAnimationFrame(frame); }
  }
  function frame(now) {
    const d = Math.min(.04, (now - then) / 1000); then = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sky.width, sky.height);
    parts = parts.filter(p => p.t < p.life && p.y < innerHeight + 120);
    for (const p of parts) {
      p.t += d; p.vy += p.g * d; p.x += p.vx * d; p.y += p.vy * d; p.r += p.s * d;
      const grow = Math.min(1, p.t * 9), fade = Math.min(1, (p.life - p.t) * 4);
      g.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr); g.rotate(p.g < 0 ? Math.sin(p.r) * .3 : p.r); g.scale(grow, grow); g.globalAlpha = Math.max(0, fade);
      draw(g, p.w, p.size);
    }
    g.globalAlpha = 1;
    ticking = parts.length ? requestAnimationFrame(frame) : 0;
    if (!ticking) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sky.width, sky.height); }
  }
  const shake = (n, f = 1) => { if (!calm && n) n.animate([0, -9, 8, -6, 5, -2, 0].map((x, i) => ({ translate: `${x * f}px ${(i % 2 ? 5 : -4) * f}px` })), { duration: 380 }); };
  const boing = (n, k = 1.18) => { if (!calm && n) n.animate([{ scale: 1 }, { scale: k }, { scale: .94 }, { scale: 1.04 }, { scale: 1 }], { duration: 480, easing: 'ease-out' }); };
  window.DK_MOTION = { burst, boing, shake, buzz, middle, calm, clamp, rand };

  /* ---------- pepper level (works in calm mode too, without the movement) ---------- */
  const dish = $('dish'), heat = $('heat'), radios = all('input[name=pepper]');
  const levels = { 'No pepper': [0, 'No pepper at all'], Mild: [1, 'A gentle kick'], Hot: [2, 'Hot! Keep a drink close'] };
  let level = 1, fire = 0;
  function setHeat(loud) {
    const r = radios.find(x => x.checked), [n, say] = levels[r.value], on = !$('pepper').hidden;
    level = n; dish.dataset.heat = on ? n : ''; heat.textContent = say;
    clearInterval(fire); if (n !== 2) parts = parts.filter(p => p.w !== 'flame' && p.w !== 'chilli');
    if (calm || !on) return;
    const box = $('dish-plate').getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
    if (n === 2) fire = setInterval(() => { if (!dish.open || document.hidden) return; const b = $('dish-plate').getBoundingClientRect(); burst(b.left + b.width / 2, b.bottom - b.height * .12, ['flame', 'flame', '#ffbe2e'], 3, { speed: 70, up: 70, gravity: -520, life: 1, spread: b.width * .56, big: .95 }); }, 130);
    if (!loud) return;
    boing(heat, 1.12);
    const icon = r.parentNode.querySelector('svg'); if (icon) boing(icon, 1.5);
    if (n === 2) { shake(dish, 1.3); shake($('dish-plate'), 1.6); burst(x, y, ['chilli', 'chilli', 'flame'], 26, { speed: 760, up: 460 }); buzz([40, 30, 90]); }
    if (n === 1) { boing($('dish-plate'), 1.08); burst(x, y, ['chilli'], 7, { speed: 380, up: 420, big: .8 }); buzz(25); }
    if (n === 0) { boing($('dish-plate'), .94); burst(x, y - box.height * .4, ['parsley'], 9, { speed: 210, up: 90, gravity: 320, life: 1.8, big: .7 }); buzz(12); }
  }
  radios.forEach(r => r.addEventListener('change', () => setHeat(true)));
  // Slide a finger along the pepper bar to turn the heat up or down.
  const bar = $('pepper').querySelector('.seg');
  bar.addEventListener('pointermove', e => {
    if (!e.buttons) return;
    const b = bar.getBoundingClientRect(), r = radios[clamp(Math.floor((e.clientX - b.left) / b.width * 3), 0, 2)];
    if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
  });

  /* ---------- things the shop tells us ---------- */
  const on = {
    open(d) { stopGame(); onTop(); setHeat(false); const [x, y] = middle($('dish-plate')); setTimeout(() => burst(x, y, forDish[d.id] || ['parsley'], 14, { speed: 520, up: 300 }), 260); },
    kind(d) { setHeat(false); const p = $('dish-plate').firstElementChild, [x, y] = middle($('dish-plate')); if (calm) return; p.animate([{ opacity: 0, transform: 'scale(.5) rotate(-70deg)' }, { opacity: 1, transform: 'scale(1.06) rotate(6deg)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' }); boing($('add'), 1.06); burst(x, y, forDish[d.id] || ['parsley'], 16, { speed: 560, up: 360 }); buzz(18); },
    qty({ d, n }) { boing($('qty'), 1.5); boing($('dish-plate'), n > 0 ? 1.1 : .92); boing($('add'), 1.05); if (n > 0) { const [x, y] = middle($('more')); burst(x, y, forDish[d.id] || ['parsley'], 4, { speed: 240, up: 420, big: .7 }); } buzz(10); },
    sign(open) { const [x, y] = middle($('sign')); burst(x, y, open ? ['parsley', 'awara', 'sausage', '#d3a261'] : ['#6b1a1d', '#d3a261'], 22, { speed: 520, up: 420 }); boing($('sign'), 1.15); },
    landed({ d, goal }) { const [x, y] = middle(goal); burst(x, y, (forDish[d.id] || []).concat('#d3a261', '#6b1a1d'), 26, { speed: 520, up: 620 }); boing($('tray-count'), 1.7); boing(goal, 1.12); buzz(35); },
    cart() { stopGame(); onTop(); all('#lines li').forEach((l, i) => l.animate([{ opacity: 0, transform: 'translateX(60px) rotate(3deg)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 + i * 70, fill: 'backwards', easing: 'cubic-bezier(.2,1.2,.4,1)' })); },
    change() { boing($('total'), 1.14); buzz(10); },
    sent() { for (let i = 0; i < 4; i++) setTimeout(() => burst(innerWidth * rand(.15, .85), -40, names.concat('#d3a261', '#6b1a1d', '#0b7a4b'), 16, { speed: 260, up: -60, gravity: 700, life: 2.4 }), i * 260); buzz([30, 40, 30, 40, 80]); },
    pour({ to, from }) {
      if (calm) return;
      if (from !== undefined) { shown = from; laid = -1; } goal = to; hit = 1; buzz(12);
      if (!to) { shown = 0; laid = 0; const [x, y] = middle($('stage')); burst(x, y, ['stick', 'sausage', 'beef', 'parsley', '#efc478'], 40, { speed: 900, up: 620 }); }
      wake();
    }
  };
  document.addEventListener('dk', e => on[e.detail.type] && on[e.detail.type](e.detail.data));
  let stageSeen = false;

  /* ---------- the bowl you load yourself ---------- */
  // Eight photos of the same bowl (photos/load-0 to load-7). Food falls and sauce is squeezed on, and each spot it reaches shows the next photo.
  let goal = 0, hit = 0, shown = 0, laid = 0, running = 0, last = 0, loads = null;
  const pot = $('pour'), k2 = pot.getContext('2d'), mask = document.createElement('canvas'), mk = mask.getContext('2d');
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rain = (what, n, wide, blob) => { // even spread over the bowl, in mixed order
    const s = Array.from({ length: n }, (_, i) => { const a = i * 2.39996, d = .8 * Math.sqrt((i + .5) / n); return { x: Math.cos(a) * d, y: Math.sin(a) * d, w: what[i % what.length], r: rnd() * 6, s: rnd() * 8 - 4, drift: rnd() * .8 - .4, size: wide * (.85 + rnd() * .35), blob }; });
    s.sort(() => rnd() - .5); s.forEach((p, i) => { p.at = .14 + .72 * i / n; }); return s;
  };
  const zig = (rows, tilt) => { const t = []; for (let j = 0; j < rows; j++) { const y = -.76 + 1.52 * j / (rows - 1), e = Math.sqrt(1 - y * y) * .86; for (let q = 0; q <= 14; q++) { const u = (j % 2 ? 1 - q / 14 : q / 14) * 2 - 1, x = u * e, yy = y + (q / 14 - .5) * .1; t.push([x * Math.cos(tilt) - yy * Math.sin(tilt), x * Math.sin(tilt) + yy * Math.cos(tilt)]); } } return t; };
  const recipe = [
    { fall: rain(['stick', 'stick', 'awara'], 26, .36, .3) }, { fall: rain(['beef'], 40, .22, .26) }, { fall: rain(['sausage'], 20, .4, .33) },
    { squeeze: zig(7, .12), wide: .36, color: '#efc478', name: 'Sauce' }, { squeeze: zig(8, .05), wide: .3, color: '#fffaf0', name: 'Cream' }, { squeeze: zig(7, -.1), wide: .34, color: '#e0301e', name: 'Ketchup' },
    { fall: [{ x: .06, y: .02, w: 'parsley', r: 1.4, s: 5, drift: .7, size: .5, blob: .5, at: .6, slow: .55 }] }
  ];
  function bottle(c, x, y, R, o, t) {
    c.save(); c.translate(x, y); c.rotate(.5 + Math.sin(t * 34) * .1); c.scale(R / 150, R / 150);
    c.fillStyle = o.color; c.strokeStyle = '#1f1310'; c.lineWidth = 4; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-4, -8); c.lineTo(4, -8); c.lineTo(17, -58); c.lineTo(-17, -58); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(-33, -74, 66, 18, 6); c.fill(); c.stroke();
    const pinch = 5 + Math.sin(t * 60) * 3; c.beginPath(); c.moveTo(-36, -76); c.bezierCurveTo(-46 + pinch, -120, -44 + pinch, -160, -40, -214); c.quadraticCurveTo(0, -232, 40, -214); c.bezierCurveTo(44 - pinch, -160, 46 - pinch, -120, 36, -76); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fbf5ea'; c.beginPath(); c.roundRect(-34, -182, 68, 62, 8); c.fill(); c.stroke();
    c.save(); c.translate(0, -151); c.fillStyle = '#6b1a1d'; c.font = '15px Shrikhand, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.name, 0, 0); c.restore();
    c.restore();
  }
  function fit() { const d = Math.min(2, devicePixelRatio || 1), W = pot.clientWidth, H = pot.clientHeight; if (pot.width !== Math.round(W * d) || pot.height !== Math.round(H * d)) { pot.width = Math.round(W * d); pot.height = Math.round(H * d); } return d; }
  function pourFrame(now) {
    const d = clamp((now - last) / 1000, 0, .05); last = now; // the first frame can be stamped before wake() ran
    const before = shown, gap = goal - shown; shown = gap > 0 ? Math.min(goal, shown + d * (gap > 1.02 ? 1.05 : .62)) : goal;
    const step = Math.ceil(shown), there = shown === goal && before !== goal;
    if (step !== laid || there) { laid = step; document.dispatchEvent(new CustomEvent('dk', { detail: { type: 'poured', data: { n: step, landed: shown === goal } } })); buzz(15); }
    if (there) { hit = 1; if (goal === 7 && stageSeen) { const [x, y] = middle($('stage')); burst(x, y, ['parsley', 'stick', 'sausage', '#d3a261', '#fbf5ea'], 40, { speed: 900, up: 560 }); shake(); } }
    hit = Math.max(0, hit - d * 3.4);
    const k = fit(), a = pot.getBoundingClientRect(), b = $('stage').getBoundingClientRect(), n = Math.min(7, Math.floor(shown)), f = n > 6 ? 0 : shown - n, o = recipe[n];
    let R = b.width / 2, jolt = 0; if (o && o.fall) o.fall.forEach(p => { const q = f - p.at; if (q > 0 && q < .05) jolt += (1 - q / .05) * p.size; });
    const X = b.left - a.left + R, Y = b.top - a.top + R + Math.min(5, jolt * 5), turn = (shown - 3.5) * .05;
    k2.setTransform(k, 0, 0, k, 0, 0); k2.clearRect(0, 0, a.width, a.height);
    k2.save(); k2.translate(X, Y); k2.rotate(turn); const z = 1 + Math.sin(hit * Math.PI) * .045; k2.scale(z, z);
    if (loads[n].naturalWidth) k2.drawImage(loads[n], -R, -R, R * 2, R * 2);
    if (o && f > 0) {
      const M = Math.round(R * 2 * k); if (mask.width !== M) mask.width = mask.height = M;
      mk.setTransform(M / 2, 0, 0, M / 2, M / 2, M / 2); mk.globalCompositeOperation = 'source-over'; mk.clearRect(-1, -1, 2, 2); mk.fillStyle = '#000';
      const rest = clamp((f - .9) / .08, 0, 1);
      if (o.fall) o.fall.forEach(p => { const q = clamp((f - p.at) / .06, 0, 1); if (!q) return; const s = p.blob * q, gr = mk.createRadialGradient(p.x, p.y, s * .62, p.x, p.y, s); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#0000'); mk.fillStyle = gr; mk.fillRect(p.x - s, p.y - s, s * 2, s * 2); });
      else { const q = clamp((f - .06) / .82, 0, 1) * (o.squeeze.length - 1), e = Math.floor(q); if (q > 0) { mk.beginPath(); o.squeeze.slice(0, e + 1).forEach(([x, y]) => mk.lineTo(x, y)); const u = o.squeeze[e], v = o.squeeze[Math.min(e + 1, o.squeeze.length - 1)]; o.tip = [u[0] + (v[0] - u[0]) * (q - e), u[1] + (v[1] - u[1]) * (q - e)]; mk.lineTo(...o.tip); mk.lineWidth = o.wide; mk.lineCap = mk.lineJoin = 'round'; mk.strokeStyle = '#000'; mk.stroke(); } else o.tip = o.squeeze[0]; }
      if (rest) { mk.fillStyle = `rgba(0,0,0,${rest})`; mk.fillRect(-1, -1, 2, 2); }
      const nx = loads[n + 1]; if (nx.naturalWidth) { mk.globalCompositeOperation = 'source-in'; mk.drawImage(nx, -1, -1, 2, 2); k2.drawImage(mask, -R, -R, R * 2, R * 2); }
    }
    k2.restore();
    const cs = Math.cos(turn), sn = Math.sin(turn), at = (x, y) => [X + (x * cs - y * sn) * R, Y + (x * sn + y * cs) * R];
    if (o && f > 0 && o.fall) o.fall.forEach(p => {
      const long = p.slow || .2, q = (f - p.at + long) / long; if (q <= 0 || q > 1.25) return;
      const [x, y] = at(p.x, p.y), g2 = Math.min(1, q), h = (1 - g2 * g2) * (Y + R * .4), sway = p.slow ? Math.sin(q * 9) * R * .35 * (1 - g2) : p.drift * R * (1 - g2);
      k2.save(); k2.translate(x + sway, y - h); k2.rotate(p.r + p.s * (1 - g2)); k2.globalAlpha = q > 1 ? 1 - (q - 1) * 4 : 1; const big = 1 + (1 - g2) * .5; k2.scale(big, big); draw(k2, p.w, p.size * R); k2.restore();
    });
    if (o && o.squeeze && f > 0) { const come = clamp(f / .06, 0, 1), go = clamp((f - .88) / .12, 0, 1), [x, y] = at(...o.tip), off = (1 - come + go) * (Y + R); k2.strokeStyle = o.color; k2.lineWidth = R * .035; k2.lineCap = 'round'; if (come === 1 && !go) { k2.beginPath(); k2.moveTo(x, y); k2.lineTo(x + 2, y - R * .13); k2.stroke(); } bottle(k2, x + off * .35, y - R * .1 - off, R, o, f); }
    running = shown !== goal || hit > 0 || loads.some(i => !i.complete) ? requestAnimationFrame(pourFrame) : 0;
  }
  function wake() { if (!running && loads && !calm) { last = performance.now(); running = requestAnimationFrame(pourFrame); } }
  if (!calm) {
    new IntersectionObserver((l, me) => { if (!l[0].isIntersecting) return; me.disconnect(); loads = Array.from({ length: 8 }, (_, i) => { const n = new Image(); n.src = `photos/load-${i}.webp`; n.onload = wake; return n; }); $('build').classList.add('drawn'); wake(); }, { rootMargin: '1200px' }).observe($('build'));
    addEventListener('resize', wake); $('stage').addEventListener('click', e => { if (goal === 7 && shown === 7) { hit = 1; wake(); const [x, y] = middle($('stage')); burst(x, y, ['stick', 'sausage', 'beef', 'parsley'], 16, { speed: 640 }); buzz(20); } });
  }
  // The tapped ingredient jumps out of its button into the bowl.
  if (!calm) all('#steps button').forEach(b => b.addEventListener('click', () => {
    const i = b.querySelector('.ing'), s = i.getBoundingClientRect(), [x, y] = middle($('stage')), dx = x - s.left - s.width / 2, dy = y - s.top - s.height / 2, g = i.cloneNode(true);
    g.classList.add('leap'); g.style.left = s.left + 'px'; g.style.top = s.top + 'px'; document.body.append(g); boing(i, 1.35);
    g.animate([{ transform: 'none' }, { transform: `translate(${dx * .5}px,${dy * .5 - 150}px) rotate(260deg) scale(1.7)`, offset: .55 }, { transform: `translate(${dx}px,${dy}px) rotate(520deg) scale(.5)`, opacity: .3 }], { duration: 620, easing: 'ease-in-out' }).onfinish = () => g.remove();
  }));
  new IntersectionObserver(l => l.forEach(x => { stageSeen = x.isIntersecting; }), { threshold: .4 }).observe($('stage'));

  /* ---------- catch game ---------- */
  const pit = $('game'), c = pit.getContext('2d'), go = $('game-go'), fills = [];
  const filling = () => { if (!fills.length) for (let i = 0; i < 8; i++) { const n = new Image(); n.src = `photos/load-${i}.webp`; fills.push(n); } };
  const treats = ['stick', 'awara', 'sausage', 'parsley', 'beef', 'corn-dog', 'samosa', 'coffee'];
  let best = 0; try { best = Math.max(0, Math.floor(Number(localStorage.getItem('dk_best'))) || 0); } catch { /* private mode */ }
  const drawBest = () => { $('game-best').textContent = best ? 'Your best: ' + best : ''; }; drawBest();
  let play = null;
  function startGame() { filling();
    const r = pit.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    pit.width = r.width * k; pit.height = r.height * k;
    play = { k, w: r.width, h: r.height, x: r.width / 2, to: r.width / 2, left: 20, score: 0, items: [], next: 0, hit: 0, t: performance.now() };
    $('arena').classList.add('playing'); document.body.classList.add('gaming'); pit.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); $('game-score').textContent = '0'; pit.focus({ preventScroll: true }); requestAnimationFrame(gameFrame);
  }
  function stopGame() { if (!play) return; play = null; $('arena').classList.remove('playing'); document.body.classList.remove('gaming'); $('game-say').textContent = 'Ready?'; }
  new IntersectionObserver(l => { if (!l[0].isIntersecting) stopGame(); }, { threshold: .15 }).observe(pit);
  function endGame() {
    const s = play.score; play = null; $('arena').classList.remove('playing'); document.body.classList.remove('gaming');
    const top = s > best; if (top) { best = s; try { localStorage.setItem('dk_best', best); } catch { /* private mode */ } }
    $('game-say').textContent = s ? s > 15 ? `Fully loaded with ${s}!${top ? ' New best!' : ''}` : `You caught ${s}. ${top ? 'New best!' : 'Fill it next time?'}` : 'So close. Go again?'; go.textContent = 'Play again'; $('game-order').hidden = false; drawBest();
    if (s) { const [x, y] = middle(pit); burst(x, y, names, 26, { speed: 760 }); }
  }
  function gameFrame(now) {
    const p = play; if (!p) return;
    const d = Math.min(.04, (now - p.t) / 1000); p.t = now; p.left -= d; p.next -= d; p.hit = Math.max(0, p.hit - d * 4);
    if (p.left <= 0) return endGame();
    const pace = 1 + (20 - p.left) / 16, bw = clamp(p.w * .24, 92, 170);
    if (p.next <= 0) { p.next = rand(.36, .62) / pace; const bad = Math.random() < .2; p.items.push({ w: bad ? 'chilli' : pick(treats), x: rand(36, p.w - 36), y: -50, v: rand(190, 270) * pace, r: rand(0, 6), s: rand(-3, 3) }); }
    p.x += (p.to - p.x) * Math.min(1, d * 16);
    c.setTransform(p.k, 0, 0, p.k, 0, 0); c.clearRect(0, 0, p.w, p.h);
    const by = p.h - bw * .36;
    p.items = p.items.filter(i => {
      i.y += i.v * d; i.r += i.s * d;
      if (i.y > by - bw * .3 && i.y < by + 20 && Math.abs(i.x - p.x) < bw * .56) {
        const bad = i.w === 'chilli', r = pit.getBoundingClientRect(); p.score = Math.max(0, p.score + (bad ? -2 : 1)); p.hit = 1; $('game-score').textContent = p.score; boing($('game-score'), 1.5);
        burst(r.left + i.x, r.top + by - bw * .3, bad ? ['flame', 'chilli'] : ['#d3a261', '#fbf5ea', 'parsley'], bad ? 9 : 5, { speed: 280, up: 300, big: .6 }); if (bad) shake($('arena')); buzz(bad ? 60 : 12); return false;
      }
      c.save(); c.translate(i.x, i.y); c.rotate(i.r); draw(c, i.w, 62); c.restore();
      return i.y < p.h + 60;
    });
    c.save(); c.translate(p.x, by); c.rotate(clamp((p.to - p.x) / 260, -.35, .35)); c.scale(1 + p.hit * .1, 1 - p.hit * .1);
    const bowlPic = fills[Math.min(7, Math.ceil(p.score / 2.5))]; if (bowlPic.naturalWidth) c.drawImage(bowlPic, -bw / 2, -bw / 2, bw, bw); c.restore();
    c.fillStyle = '#d3a261'; c.fillRect(0, 0, p.w * p.left / 20, 6);
    requestAnimationFrame(gameFrame);
  }
  go.addEventListener('click', startGame);
  pit.addEventListener('pointermove', e => { if (play) play.to = clamp(e.clientX - pit.getBoundingClientRect().left, 40, play.w - 40); });
  pit.addEventListener('pointerdown', e => { if (play) play.to = clamp(e.clientX - pit.getBoundingClientRect().left, 40, play.w - 40); });
  pit.addEventListener('keydown', e => { if (play && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); play.to = clamp(play.to + (e.key === 'ArrowLeft' ? -70 : 70), 40, play.w - 40); } });

  /* ---------- pick something for me ---------- */
  $('surprise').addEventListener('click', () => {
    const cards = all('#dishes li:not([hidden]) .card'), open = cards.filter(x => !x.dataset.off); if (!open.length) return;
    const win = pick(open); if (calm) return win.click();
    $('surprise').disabled = true; let n = 0; const hops = 13;
    (function hop() {
      cards.forEach(x => x.classList.remove('lit'));
      const now = n === hops ? win : cards[n % cards.length]; now.classList.add('lit'); buzz(8);
      if (n === hops || n === 0) now.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (n++ < hops) return setTimeout(hop, 55 + n * n * 1.6);
      setTimeout(() => { const [x, y] = middle(win); burst(x, y, forDish[win.dataset.id] || ['parsley'], 24); boing(win, 1.08); }, 420);
      setTimeout(() => { win.classList.remove('lit'); $('surprise').disabled = false; if (!document.querySelector('dialog[open]')) win.click(); }, 1150);
    })();
  });

  if (calm) return;
  document.documentElement.classList.add('lively');

  /* ---------- headings jump letter by letter ---------- */
  const seen = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('go'); seen.unobserve(x.target); } }), { rootMargin: '0px 0px -12% 0px' });
  all('main h2').forEach(h => {
    const text = h.textContent; let i = 0; h.setAttribute('aria-label', text); h.classList.add('jump');
    h.replaceChildren(...text.split(' ').flatMap((w, n) => { const word = make('span', 'w'); word.setAttribute('aria-hidden', 'true'); word.append(...[...w].map(ch => { const s = make('span', 'l', ch); s.style.setProperty('--n', i++); return s; })); return n ? [' ', word] : [word]; }));
    seen.observe(h);
  });
  document.addEventListener('pointerover', e => { if (e.target.classList && e.target.classList.contains('l')) hop(e.target); });
  const hop = n => { if (!n.getAnimations().some(a => a.id === 'hop')) n.animate([{ translate: '0 0' }, { translate: '0 -.32em', rotate: rand(-14, 14) + 'deg' }, { translate: '0 .06em' }, { translate: '0 0' }], { duration: 460, easing: 'ease-out' }).id = 'hop'; };

  /* ---------- the bowl: spin it like a wheel, tap it and food jumps out ---------- */
  const hero = $('home'), bowl = $('bowl'), pic = bowl.querySelector('img'), hint = $('bowl-hint');
  let angle = 0, spin = 0, grip = null, moved = 0;
  const at = e => { const [x, y] = middle(bowl); return Math.atan2(e.clientY - y, e.clientX - x) * 180 / Math.PI; };
  bowl.addEventListener('pointerdown', e => { grip = at(e); moved = 0; spin = 0; });
  addEventListener('pointermove', e => { if (grip === null) return; const a = at(e), d = ((a - grip + 540) % 360) - 180; grip = a; angle += d; spin = spin * .6 + d * 60 * .4; moved += Math.abs(d); });
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { grip = null; }));
  bowl.addEventListener('click', () => {
    if (moved > 6) { moved = 0; hint.classList.add('off'); return; }
    hint.classList.add('off'); const [x, y] = middle(bowl); spin += 520; boing(bowl, 1.07); buzz(30);
    burst(x, Math.min(y, innerHeight - 90), names.concat('#6b1a1d', '#fbf5ea', '#d3a261'), 34, { speed: 900, up: 520 }); const h = hero.getBoundingClientRect();
    toys.forEach(t => { const a = Math.atan2(t.y - (y - h.top), t.x - (x - h.left)); t.vx += Math.cos(a) * 1500; t.vy += Math.sin(a) * 1500; t.vr += rand(-700, 700); });
  });

  /* ---------- floating food you can grab and throw ---------- */
  const wide = matchMedia('(min-width:960px)');
  const spots = [['coffee', -152, 1.1, .4], ['stick', -118, 1.02, .27], ['awara', -42, 1.03, .3], ['parsley', -12, 1.04, .2], ['sausage', 22, 1.03, .25], ['sauce', 52, 1.02, .3], ['corn-dog', -80, 1.0, .26]];
  const smallSpots = [['coffee', -36, 1.02, .34], ['stick', -100, 1.0, .24], ['awara', 2, 1.0, .27], ['parsley', -68, 1.02, .18], ['sausage', 172, .98, .22], ['sauce', 44, 1.0, .28], ['corn-dog', 142, 1.02, .24]];
  const toys = spots.map(([n]) => { const i = make('img', 'toy'); i.src = `photos/bits/${n}.webp`; i.alt = ''; i.draggable = false; i.setAttribute('aria-hidden', 'true'); hero.append(i); return { i, x: 0, y: 0, vx: 0, vy: 0, r: rand(-30, 30), vr: 0, p: rand(0, 6), held: null }; });
  let px = 0, py = 0;
  function place(first) {
    // Measured without its rolling animation: on computers the bowl is centred on its top edge.
    const h = { width: hero.clientWidth, height: hero.clientHeight }, box = bowl.parentNode, R = box.offsetWidth / 2;
    const x0 = wide.matches ? box.offsetLeft + R : h.width / 2, y0 = box.offsetTop + R * (wide.matches ? 0 : 1);
    toys.forEach((t, k) => {
      const [, a, d, s] = (wide.matches ? spots : smallSpots)[k], q = a * Math.PI / 180, w = s * R * (wide.matches ? 1 : 1.15);
      t.w = w; t.cx = x0; t.cy = y0; t.i.style.width = w + 'px'; t.i.style.height = w + 'px';
      t.hx = clamp(x0 + Math.cos(q) * R * d, w * .45, h.width - w * .45); t.hy = clamp(y0 + Math.sin(q) * R * d, w * .5, h.height - w * .45);
      if (first) { t.x = x0; t.y = y0; t.vx = (t.hx - x0) * 5; t.vy = (t.hy - y0) * 5; t.vr = rand(-500, 500); }
    });
  }
  toys.forEach(t => {
    t.i.addEventListener('pointerdown', e => { const h = hero.getBoundingClientRect(); t.held = { dx: t.x - (e.clientX - h.left), dy: t.y - (e.clientY - h.top), go: 0 }; t.i.setPointerCapture(e.pointerId); t.i.classList.add('held'); buzz(8); });
    t.i.addEventListener('pointermove', e => { if (!t.held) return; const h = hero.getBoundingClientRect(), nx = e.clientX - h.left + t.held.dx, ny = e.clientY - h.top + t.held.dy; t.held.go += Math.abs(nx - t.x) + Math.abs(ny - t.y); t.vx = t.vx * .5 + (nx - t.x) * 26; t.vy = t.vy * .5 + (ny - t.y) * 26; t.x = nx; t.y = ny; t.free = 1.1; });
    const drop = e => { if (!t.held) return; const tapped = t.held.go < 6 && e.type === 'pointerup'; t.held = null; t.i.classList.remove('held'); if (tapped) { t.vy -= 1100; t.vx += rand(-500, 500); t.vr += 1200; const [x, y] = middle(t.i); burst(x, y, ['#d3a261', '#fbf5ea', 'parsley'], 9, { speed: 420, up: 220, big: .7 }); } };
    t.i.addEventListener('pointerup', drop); t.i.addEventListener('pointercancel', drop);
  });
  hero.addEventListener('pointermove', e => { if (!mouse) return; const h = hero.getBoundingClientRect(); px = (e.clientX - h.left) / h.width - .5; py = (e.clientY - h.top) / h.height - .5; });
  let heroOn = true, heroThen = 0;
  function heroFrame(now) {
    if (!heroOn) { heroThen = 0; return; }
    const d = heroThen ? Math.min(.033, (now - heroThen) / 1000) : .016; heroThen = now;
    if (grip === null) { angle += spin * d; spin *= Math.exp(-1.6 * d); }
    pic.style.rotate = angle + scrollY * .09 + 'deg';
    const W = hero.clientWidth, H = hero.clientHeight;
    toys.forEach((t, k) => {
      if (!t.held) {
        t.free = Math.max(0, (t.free || 0) - d);
        const sw = Math.sin(now / 2300 + t.p) * .13, ox = t.hx - t.cx, oy = t.hy - t.cy; // each piece swings along the edge of the bowl
        const pull = t.free > 0 ? 6 : 46, hx = t.cx + ox * Math.cos(sw) - oy * Math.sin(sw) - px * (24 + k * 12), hy = t.cy + ox * Math.sin(sw) + oy * Math.cos(sw) - py * (18 + k * 9) + Math.sin(now / 900 + t.p) * 9;
        t.vx += (hx - t.x) * pull * d; t.vy += (hy - t.y) * pull * d; const f = Math.exp(-(t.free > 0 ? 1 : 4.4) * d); t.vx *= f; t.vy *= f;
        t.x += t.vx * d; t.y += t.vy * d; const e = t.w * .35;
        if (t.x < e || t.x > W - e) { t.x = clamp(t.x, e, W - e); t.vx *= -.75; t.vr += t.vy * .4; } if (t.y < e || t.y > H - e) { t.y = clamp(t.y, e, H - e); t.vy *= -.75; t.vr += t.vx * .4; }
        t.vr *= Math.exp(-1.7 * d); t.r += (t.vr + Math.sin(now / 1300 + t.p) * 9) * d;
      }
      t.i.style.transform = `translate3d(${t.x - t.w / 2}px,${t.y - t.w / 2}px,0) rotate(${t.r}deg)`;
    });
    requestAnimationFrame(heroFrame);
  }
  const introTime = document.documentElement.classList.contains('seen') ? 500 : 1750;
  setTimeout(() => { place(true); hero.classList.add('ready'); requestAnimationFrame(heroFrame); const [x, y] = middle(bowl); if (scrollY < 200) burst(x, Math.min(y, innerHeight - 60), names.concat('#d3a261', '#fbf5ea'), 22, { speed: 820, up: 520 });
    new IntersectionObserver(l => { const was = heroOn; heroOn = l[0].isIntersecting; if (heroOn && !was) requestAnimationFrame(heroFrame); }).observe(hero); }, introTime);
  addEventListener('resize', () => place());

  /* ---------- more life: steam, circling food, cards that pop, rolling food ---------- */
  const steam = box => { const s = make('span', 'steam'); s.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 4; i++) s.append(make('i')); box.append(s); };
  const bit = (n, c) => { const i = make('img', c); i.src = `photos/bits/${n}.webp`; i.alt = ''; i.draggable = false; i.loading = 'lazy'; return i; };
  steam(bowl.parentNode);
  const star = document.querySelector('.plate.cut'), ring = star && star.closest('.card-pic');
  if (ring) { const o = make('span', 'orbit'); o.setAttribute('aria-hidden', 'true'); ['awara', 'parsley', 'sausage', 'stick', 'awara-2', 'parsley', 'sausage', 'stick'].forEach(n => o.append(bit(n, 'moon'))); ring.prepend(o); steam(ring); }
  const popped = new IntersectionObserver(l => l.forEach(x => {
    if (!x.isIntersecting) return; popped.unobserve(x.target); const p = x.target.querySelector('.card-pic'), k = all('.card').indexOf(x.target), [cx, cy] = middle(p);
    setTimeout(() => { if (document.querySelector('dialog[open]')) return; burst(cx, cy, forDish[x.target.dataset.id] || ['parsley'], 9, { speed: 560, up: 420, big: .9 }); boing(p, 1.07); }, 200 + k % 3 * 130);
  }), { threshold: .7 });
  all('.card').forEach(c => popped.observe(c));
  const parade = make('div', 'parade'), row = ['awara', 'sausage', 'coffee', 'parsley', 'corn-dog', 'awara-2', 'sauce', 'samosa', 'dip', 'corn-dog'].map(n => bit(n, 'roller'));
  parade.setAttribute('aria-hidden', 'true'); parade.append(...row); $('how').before(parade);
  let rolling = 0, near = false;
  const roll = () => { rolling = 0; const b = parade.getBoundingClientRect(), W = b.width, s = b.height * .72, span = W + s * 2, gapX = Math.max(s * 1.35, span / row.length), t = (innerHeight - b.top) * 1.15;
    row.forEach((i, k) => { const x = ((t + k * gapX) % (gapX * row.length)) - s * 1.2; i.style.transform = `translate(${x}px,${-Math.abs(Math.sin(t / 95 + k * 1.3)) * b.height * .2}px) rotate(${(t + k * 70) / s * 115}deg)`; }); };
  const askRoll = () => { if (near && !rolling) rolling = requestAnimationFrame(roll); };
  new IntersectionObserver(l => { near = l[0].isIntersecting; askRoll(); }, { rootMargin: '80px' }).observe(parade);
  addEventListener('scroll', askRoll, { passive: true }); addEventListener('resize', askRoll);
  parade.addEventListener('click', e => { burst(e.clientX, e.clientY, names, 14, { speed: 620, up: 420 }); buzz(15); });

  /* ---------- cards lean towards you ---------- */
  const dress = card => {
    const p = card.querySelector('.card-pic');
    const lean = e => { const b = p.getBoundingClientRect(), x = clamp((e.clientX - b.left) / b.width, 0, 1) - .5, y = clamp((e.clientY - b.top) / b.height, 0, 1) - .5; p.style.transform = `perspective(700px) rotateY(${x * 24}deg) rotateX(${-y * 24}deg) scale(1.04)`; p.style.setProperty('--gx', (x + .5) * 100 + '%'); p.style.setProperty('--gy', (y + .5) * 100 + '%'); p.classList.add('lean'); };
    const rest = () => { p.style.transform = ''; p.classList.remove('lean'); };
    card.addEventListener('pointermove', lean); card.addEventListener('pointerdown', lean);
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(t => card.addEventListener(t, rest));
    card.addEventListener('click', () => boing(card.querySelector('.burst'), 1.5));
  };
  all('.card').forEach(dress);
  document.addEventListener('dk', e => { if (e.detail.type === 'card') { dress(e.detail.data); popped.observe(e.detail.data); } });
  all('.btn,.tray-btn').forEach(b => {
    if (mouse) { b.addEventListener('pointermove', e => { const [x, y] = middle(b); b.style.translate = `${clamp((e.clientX - x) * .22, -14, 14)}px ${clamp((e.clientY - y) * .3, -9, 9)}px`; }); b.addEventListener('pointerleave', () => { b.style.translate = ''; }); }
    b.addEventListener('pointerdown', () => boing(b, .93));
  });

  /* ---------- the yellow ribbon follows your scrolling, and you can push it ---------- */
  const tape = $('ticker'), ribbon = tape.parentNode; tape.classList.add('driven');
  let tx = 0, tv = 0, lastY = scrollY, hold = null, tapeOn = false, tapeThen = 0;
  ribbon.addEventListener('pointerdown', e => { hold = e.clientX; ribbon.setPointerCapture(e.pointerId); });
  ribbon.addEventListener('pointermove', e => { if (hold === null) return; tx += e.clientX - hold; tv = (e.clientX - hold) * 40; hold = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(t => ribbon.addEventListener(t, () => { hold = null; }));
  function tapeFrame(now) {
    if (!tapeOn) { tapeThen = 0; return; }
    const d = tapeThen ? Math.min(.04, (now - tapeThen) / 1000) : .016; tapeThen = now;
    tv += (lastY - scrollY) * 7; lastY = scrollY; tv = clamp(tv, -2600, 2600); tv *= Math.exp(-3 * d);
    if (hold === null) tx += (tv - 70) * d;
    const half = tape.scrollWidth / 2; if (half) tx = ((tx % half) - half) % half;
    tape.style.transform = `translate3d(${tx}px,0,0) skewX(${clamp(tv / 90, -20, 20)}deg)`; requestAnimationFrame(tapeFrame);
  }
  new IntersectionObserver(l => { const was = tapeOn; tapeOn = l[0].isIntersecting; if (tapeOn && !was) { lastY = scrollY; requestAnimationFrame(tapeFrame); } }).observe(ribbon);

  /* ---------- kitchen strip: drag it, cards swing and turn ---------- */
  const strip = document.querySelector('.strip'), slides = [...strip.children]; let sx = null, sdrag = 0, due = 0;
  const turn = () => { due = 0; const m = innerWidth / 2; slides.forEach(s => { const o = clamp((s.offsetLeft - strip.scrollLeft + s.offsetWidth / 2 - m) / m, -1.3, 1.3); s.style.transform = `perspective(900px) rotateY(${o * -26}deg) rotate(${o * 3}deg) scale(${1.04 - Math.abs(o) * .13})`; }); };
  const later = () => { due = due || requestAnimationFrame(turn); }; strip.addEventListener('scroll', later, { passive: true }); addEventListener('resize', later); turn();
  if (mouse) {
    strip.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { sx = e.clientX; sdrag = 0; } });
    addEventListener('pointermove', e => { if (sx === null) return; strip.classList.add('drag'); strip.scrollLeft -= e.clientX - sx; sdrag += Math.abs(e.clientX - sx); sx = e.clientX; });
    addEventListener('pointerup', () => { sx = null; strip.classList.remove('drag'); });
    strip.addEventListener('click', e => { if (sdrag > 8) { e.stopPropagation(); e.preventDefault(); } sdrag = 0; }, true);
    strip.addEventListener('dragstart', e => e.preventDefault());
  }

  /* ---------- messages, steps and logos answer a tap ---------- */
  all('#said-list li').forEach(li => li.addEventListener('click', e => { boing(li, 1.08); burst(e.clientX, e.clientY, ['\u2764\uFE0F', '\u{1F60B}', '\u{1F525}'], 10, { speed: 220, up: 460, big: .6 }); buzz(12); }));
  all('.how li').forEach((li, i) => li.addEventListener('click', () => { li.classList.remove('whirl'); void li.offsetWidth; li.classList.add('whirl'); const b = li.getBoundingClientRect(); burst(b.left + 40, b.top + 40, [['corn-dog', 'samosa', 'awara'], ['#0b7a4b', '#25d366', '#fbf5ea'], ['#d3a261', '#fbf5ea']][i], 14, { speed: 460 }); }));
  all('.sticker,footer img').forEach(n => n.addEventListener('click', () => { n.animate([{ rotate: '0deg' }, { rotate: '720deg' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' }); const [x, y] = middle(n); burst(x, y, names, 16); }));
  all('input[name=way]').forEach(r => r.addEventListener('change', () => buzz(12)));

  /* ---------- tap anywhere: sauce splashes ---------- */
  document.addEventListener('pointerdown', e => {
    if (e.target.closest('.toy,#bowl,canvas,input,.clip')) return;
    const light = e.target.closest('.hero,.kitchen,.how,.build,.top,.game,footer'); burst(e.clientX, e.clientY, light ? ['#d3a261', '#fbf5ea'] : ['#6b1a1d', '#d3a261'], 6, { speed: 210, up: 150, life: .7, big: .7 });
  });

  /* ---------- sauce line shows how far down you are ---------- */
  const line = make('i', 'poured'); document.querySelector('.top').append(line); let ld = 0;
  const pour = () => { ld = 0; line.style.transform = `scaleX(${clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1)})`; };
  addEventListener('scroll', () => { ld = ld || requestAnimationFrame(pour); }, { passive: true });

  /* ---------- shake the phone (where the phone allows it) ---------- */
  let shookAt = 0;
  addEventListener('devicemotion', e => { const a = e.acceleration; if (!a || a.x === null) return; const f = Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z); if (f > 32 && Date.now() - shookAt > 1400) { shookAt = Date.now(); burst(innerWidth / 2, innerHeight * .55, names, 34, { speed: 900, up: 600 }); buzz(60); } });
})();
