// Sends anonymous visit counts, and the orders people place, to your Supabase database.
(() => {
  const cfg = window.DK_CONFIG || {};
  const url = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
  const key = String(cfg.supabaseKey || '');
  const ready = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key && !key.startsWith('sb_secret_');

  const read = (s, k) => { try { return s.getItem(k); } catch { return null; } };
  const write = (s, k, v) => { try { s.setItem(k, v); } catch { /* storage blocked */ } };
  const bot = /bot|crawl|spider|preview|lighthouse|facebookexternalhit/i.test(navigator.userAgent);
  const allowed = () => ready && !bot && !navigator.globalPrivacyControl &&
    read(localStorage, 'dk_no_count') !== '1' && read(localStorage, 'dk_owner') !== '1';

  const uuid = () => crypto.randomUUID ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c =>
      (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));

  let visitor, visit;
  // A visit ends after 30 minutes without activity.
  function ids() {
    visitor = visitor || read(localStorage, 'dk_visitor') || uuid();
    write(localStorage, 'dk_visitor', visitor);
    if (!visit) { try { visit = JSON.parse(read(sessionStorage, 'dk_visit')); } catch { /* start fresh */ } }
    if (!visit || !visit.id || Date.now() - visit.last > 30 * 60e3) visit = { id: uuid(), seconds: 0, last: Date.now() };
  }
  function keep() { visit.last = Date.now(); write(sessionStorage, 'dk_visit', JSON.stringify(visit)); }

  function source() {
    const clean = s => s.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 60);
    const asked = new URLSearchParams(location.search), link = clean(asked.get('from') || asked.get('utm_source') || '');
    if (link) { // a link you shared, such as /instagram. The address is tidied, so passing it on does not count as Instagram again
      write(sessionStorage, 'dk_source', link);
      ['from', 'utm_source'].forEach(k => asked.delete(k));
      try { history.replaceState(history.state, '', location.pathname + (String(asked) && '?' + asked) + location.hash); } catch { /* ignore */ }
      return link;
    }
    const saved = read(sessionStorage, 'dk_source');
    if (saved) return saved;
    let s = '';
    if (document.referrer) {
      try { const h = new URL(document.referrer).hostname; if (h !== location.hostname) s = (/(?:^|\.)(instagram|tiktok|facebook|whatsapp|google)\./.exec(h) || [])[1] || clean(h.replace(/^(www|m|l|lm)\./, '')); } catch { /* ignore */ }
    }
    s = s || 'direct';
    write(sessionStorage, 'dk_source', s);
    return s;
  }
  const w = Math.min(screen.width, screen.height);
  const touch = matchMedia('(pointer:coarse)').matches;
  const device = touch ? (w < 600 ? 'phone' : 'tablet') : 'computer';

  const who = () => { ids(); return { p_visit: visit.id, p_visitor: visitor, p_seconds: Math.round(visit.seconds), p_device: device, p_source: source() }; };
  const post = (fn, body) => fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST', keepalive: true, headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  function call(fn, body) {
    const all = { ...who(), ...body }; keep();
    return post(fn, all).catch(() => { /* counting must never break ordering */ });
  }

  // An order waits on this device until the database has it, so a bad connection can't lose it.
  // Sending the same code twice is safe: it is only counted once.
  function unsent(change) {
    let list = []; try { list = JSON.parse(read(localStorage, 'dk_unsent')) || []; } catch { /* none */ }
    if (!Array.isArray(list)) list = [];
    if (change) { list = change(list); if (list.length) write(localStorage, 'dk_unsent', JSON.stringify(list)); else try { localStorage.removeItem('dk_unsent'); } catch { /* ignore */ } }
    return list;
  }
  let sending = false;
  async function resend() {
    if (!ready || sending) return; sending = true;
    for (let next; (next = unsent()[0]);) {
      let r; try { r = await post('place_order', next); } catch { break; }
      if (!r.ok && (r.status >= 500 || r.status === 429)) break;
      unsent(list => list.filter(x => x.p_code !== next.p_code));
    }
    sending = false;
  }
  addEventListener('online', resend);

  let queue = [], timer, since = document.visibilityState === 'visible' ? Date.now() : 0;
  // Only time with the page actually on screen counts.
  function clock() {
    if (!allowed()) return;
    ids();
    if (since) { visit.seconds += Math.min((Date.now() - since) / 1000, 60); since = Date.now(); }
  }
  function flush() {
    clearTimeout(timer); timer = 0;
    if (!allowed()) { queue = []; return; }
    clock();
    call('track', { p_events: queue.splice(0, 40) });
  }

  window.DK_TRACK = {
    event(type, item) {
      if (!allowed()) return;
      queue.push(item ? { type, item } : { type });
      if (!timer) timer = setTimeout(flush, 1500);
    },
    order(o) {
      if (!ready || bot) return;
      const body = { p_code: o.code, p_items: o.items, p_total: o.total, p_fulfilment: o.way, p_name: o.name, p_phone: o.phone, p_day: o.day || null };
      if (allowed()) { flush(); Object.assign(body, who()); keep(); }
      else Object.assign(body, { p_visit: null, p_visitor: null, p_seconds: 0, p_device: 'unknown', p_source: 'direct' });
      unsent(list => [...list, body].slice(-5)); resend();
    },
    isOn: () => read(localStorage, 'dk_no_count') !== '1' && !navigator.globalPrivacyControl,
    toggle() {
      if (this.isOn()) { write(localStorage, 'dk_no_count', '1'); try { localStorage.removeItem('dk_visitor'); sessionStorage.removeItem('dk_visit'); } catch { /* ignore */ } visitor = visit = null; }
      else { try { localStorage.removeItem('dk_no_count'); } catch { /* ignore */ } }
    }
  };

  flush(); resend();
  setInterval(() => { if (document.visibilityState === 'visible') { flush(); resend(); } }, 20000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { flush(); since = 0; } else since = Date.now();
  });
})();
