// The parts of the site you control from the dashboard: the menu, and whether you are taking orders.
// menu.js is the starting menu. Whatever was changed in the dashboard is laid over it here.
(() => {
  const cfg = window.DK_CONFIG || {}, base = window.DK_MENU, known = new Map();
  const url = String(cfg.supabaseUrl || '').replace(/\/+$/, ''), key = String(cfg.supabaseKey || '');
  const ready = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key && !key.startsWith('sb_secret_');
  const start = base.map(d => { known.set(d.id, d); return { ...d }; });
  const words = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const picture = v => typeof v === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '';

  // Each dish keeps the same object, so anything already on screen sees the change.
  function merge(rows) {
    const saved = new Map((Array.isArray(rows) ? rows : []).filter(r => r && /^[a-z0-9-]{1,40}$/.test(r.id)).map(r => [r.id, r]));
    return [...start.map(d => d.id), ...[...saved.keys()].filter(id => !start.some(d => d.id === id))].map(id => {
      const old = start.find(d => d.id === id) || { id, photo: '' }, r = saved.get(id), d = known.get(id) || {}; known.set(id, d);
      const photo = d.photo, v = d.photoV;
      Object.keys(d).forEach(k => delete d[k]); Object.assign(d, old, { hidden: false, photoV: 0 });
      if (r) {
        Object.assign(d, { name: words(r.name, 60) || old.name || id, about: words(r.about, 200), price: Number.isInteger(r.price) ? r.price : null, drink: !!r.drink, soldOut: !!r.sold_out, hidden: !!r.hidden, photoV: Number(r.photo_v) || 0 });
        d.pepper = r.pepper === 'Pepper' ? true : words(r.pepper, 40) || false;
        if (d.photoV) { d.cut = false; d.photo = v === d.photoV ? photo : ''; }
      }
      return d;
    });
  }

  const live = window.DK_LIVE = { open: null, notice: '', merge, photo, changed: () => {} };
  async function photo(d) { // a picture you uploaded, kept on the device until you change it
    const v = d.photoV; if (!v || !ready) return;
    const name = `${location.origin}/dish-photo/${d.id}/${v}`; let box = null, src = '';
    try { box = await caches.open('dk-photos'); const hit = await box.match(name); if (hit) src = picture(await hit.text()); } catch { /* no storage */ }
    if (!src) {
      const r = await fetch(`${url}/rest/v1/rpc/dish_photo?p_id=${d.id}`, { headers: { apikey: key } }); if (!r.ok) return;
      src = picture(await r.json()); if (src && box) try { await box.put(name, new Response(src)); } catch { /* full */ }
    }
    if (src && d.photoV === v) d.photo = src;
  }

  if (!document.documentElement.hasAttribute('data-shop') || !ready) return;
  let last = '', stamp = 0;
  function use(data, fresh) {
    base.splice(0, base.length, ...merge(data.dishes).filter(d => !d.hidden));
    live.open = fresh ? data.open !== false : null; live.notice = fresh ? words(data.notice, 120) : '';
    base.filter(d => d.photoV && !d.photo).forEach(d => photo(d).then(() => { if (d.photo) live.changed(); }).catch(() => {}));
  }
  try { // last known menu first, so the right prices show at once
    const kept = JSON.parse(localStorage.getItem('dk_live')); if (kept && kept.data) { last = JSON.stringify(kept.data); use(kept.data, Date.now() - kept.at < 10 * 60e3); }
  } catch { /* first visit */ }
  live.check = async () => {
    if (Date.now() - stamp < 4000) return; stamp = Date.now();
    try {
      const r = await fetch(`${url}/rest/v1/rpc/shop_info`, { headers: { apikey: key }, cache: 'no-store' }); if (!r.ok) return;
      const data = await r.json(), text = JSON.stringify(data); if (!data || !Array.isArray(data.dishes)) return;
      try { localStorage.setItem('dk_live', JSON.stringify({ at: Date.now(), data })); } catch { /* full or private */ }
      if (text === last && live.open !== null) return;
      last = text; use(data, true); live.changed();
    } catch { /* offline: keep what we have */ }
  };
  live.check();
  setInterval(() => { if (document.visibilityState === 'visible') live.check(); }, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') live.check(); });
})();
