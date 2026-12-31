-- Dalwa's Kitchen: database setup for Supabase.
-- Safe to run more than once.
--
-- BEFORE YOU RUN THIS
--   1. In Supabase, open Authentication > Users > Add user, and create your own
--      login (your email and a long password). Tick "Auto Confirm User".
--   2. On the line marked CHANGE THIS at the bottom, put that same email.
--
-- HOW IT IS PROTECTED
--   Visitors can only add visit, activity and order records, through two functions
--   that check everything they receive. They can never read anything back.
--   Only logins listed in the "admins" table can read the numbers, or the names and
--   phone numbers customers give when they order.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.visits (
  id             uuid primary key,
  visitor_id     uuid not null,
  started_at     timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  active_seconds integer not null default 0 check (active_seconds between 0 and 21600),
  device         text not null default 'unknown',
  source         text not null default 'direct'
);
create index if not exists visits_started_idx on public.visits (started_at);
create index if not exists visits_visitor_idx on public.visits (visitor_id, started_at);

create table if not exists public.events (
  id         bigint generated always as identity primary key,
  visit_id   uuid not null references public.visits (id) on delete cascade,
  type       text not null,
  item_id    text,
  created_at timestamptz not null default now()
);
create index if not exists events_visit_idx on public.events (visit_id);
create index if not exists events_created_idx on public.events (created_at);

create table if not exists public.orders (
  code       text primary key,
  visit_id   uuid references public.visits (id) on delete set null,
  items      jsonb not null,
  total      integer not null check (total between 0 and 10000000),
  fulfilment text not null check (fulfilment in ('delivery', 'pickup')),
  status     text not null default 'sent'
             check (status in ('sent', 'confirmed', 'delivered', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at);
alter table public.orders
  add column if not exists name     text check (char_length(name) <= 60),
  add column if not exists phone    text check (phone ~ '^[1-9][0-9]{7,14}$'),
  add column if not exists ready_on date,          -- the day the customer wants the food
  add column if not exists paid_at  timestamptz;   -- set when you approve the order
update public.orders set paid_at = created_at where paid_at is null and status in ('confirmed', 'delivered');
create index if not exists orders_phone_idx on public.orders (phone);
create index if not exists orders_status_idx on public.orders (status);

-- Whether you are taking orders. There is only ever one row.
create table if not exists public.shop_state (
  only_one   boolean primary key default true check (only_one),
  open       boolean not null default true,
  notice     text not null default '' check (char_length(notice) <= 120),
  changed_at timestamptz not null default now()
);
insert into public.shop_state default values on conflict do nothing;

-- Dishes you added or changed in the dashboard. They are laid over menu.js.
create table if not exists public.dishes (
  id       text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name     text not null check (char_length(name) between 1 and 60),
  about    text not null default '' check (char_length(about) <= 200),
  price    integer check (price between 0 and 1000000),
  drink    boolean not null default false,
  pepper   text not null default '' check (char_length(pepper) <= 40),
  sold_out boolean not null default false,
  hidden   boolean not null default false,
  photo    text check (char_length(photo) <= 400000 and photo ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$'),
  photo_v  bigint not null default 0,
  added_at timestamptz not null default now()
);

-- Lock every table. With no policies, nobody can touch them directly from the website.
alter table public.admins enable row level security;
alter table public.visits enable row level security;
alter table public.events enable row level security;
alter table public.orders enable row level security;
alter table public.shop_state enable row level security;
alter table public.dishes enable row level security;
revoke all on public.admins, public.visits, public.events, public.orders, public.shop_state, public.dishes from anon, authenticated;

-- Internal: make sure a visit exists. Returns false if the visit is refused.
create or replace function public.dk_touch_visit(p_visit uuid, p_visitor uuid, p_seconds integer, p_device text, p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_visit is null or p_visitor is null then return false; end if;

  update public.visits
     set last_seen_at = now(),
         -- time can only go up, and never faster than the real clock
         active_seconds = greatest(active_seconds,
           least(coalesce(p_seconds, 0), 21600, extract(epoch from now() - started_at)::integer + 30))
   where id = p_visit and visitor_id = p_visitor;
  if found then return true; end if;

  -- flood guard: stop recording new visits if thousands arrive within ten minutes
  if (select count(*) from public.visits where started_at > now() - interval '10 minutes') >= 2000 then
    return false;
  end if;

  insert into public.visits (id, visitor_id, active_seconds, device, source)
  values (
    p_visit, p_visitor, least(greatest(coalesce(p_seconds, 0), 0), 30),
    case when p_device in ('phone', 'tablet', 'computer') then p_device else 'unknown' end,
    case when p_source ~ '^[a-z0-9._-]{1,60}$' then p_source else 'direct' end
  ) on conflict (id) do nothing;
  return found;
end $$;

-- Called by the website to record activity.
create or replace function public.track(p_visit uuid, p_visitor uuid, p_seconds integer, p_device text, p_source text, p_events jsonb default '[]')
returns void language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
  if not public.dk_touch_visit(p_visit, p_visitor, p_seconds, p_device, p_source) then return; end if;
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events) > 40 then return; end if;

  select count(*) into used from public.events where visit_id = p_visit;
  if used >= 400 then return; end if;

  insert into public.events (visit_id, type, item_id)
  select p_visit, e ->> 'type', case when e ->> 'item' ~ '^[a-z0-9-]{1,40}$' then e ->> 'item' end
    from jsonb_array_elements(p_events) e
   where e ->> 'type' in ('dish_view', 'add_to_cart', 'cart_open', 'checkout_open', 'whatsapp_chat');
end $$;

-- Internal: keep only well-formed food lines.
create or replace function public.dk_clean_items(p_items jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare clean jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad order'; end if;
  if jsonb_array_length(p_items) not between 1 and 40 then raise exception 'bad order'; end if;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', i ->> 'id', 'qty', (i ->> 'qty')::integer,
           'pepper', case when i ->> 'pepper' in ('No pepper', 'Mild', 'Hot') then i ->> 'pepper' end))) into clean
    from jsonb_array_elements(p_items) i
   where i ->> 'id' ~ '^[a-z0-9-]{1,40}$' and i ->> 'qty' ~ '^[1-9][0-9]?$';
  if clean is null then raise exception 'bad order'; end if;
  return clean;
end $$;

-- Internal: tidy a name, and refuse anything that is not a phone number.
create or replace function public.dk_clean_name(p_name text)
returns text language sql immutable set search_path = '' as $$
  select nullif(left(btrim(regexp_replace(p_name, '[[:cntrl:][:space:]]+', ' ', 'g')), 60), '');
$$;
create or replace function public.dk_clean_phone(p_phone text)
returns text language sql immutable set search_path = '' as $$
  select case when p_phone ~ '^[1-9][0-9]{7,14}$' then p_phone end;
$$;

-- Called by the website when someone sends an order to WhatsApp.
drop function if exists public.place_order(uuid, uuid, integer, text, text, text, jsonb, integer, text);
create or replace function public.place_order(p_visit uuid, p_visitor uuid, p_seconds integer, p_device text, p_source text,
                                              p_code text, p_items jsonb, p_total integer, p_fulfilment text,
                                              p_name text default null, p_phone text default null, p_day text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  clean jsonb; v uuid; wanted integer; today date := (now() at time zone 'Africa/Lagos')::date;
begin
  if p_code !~ '^DK-[A-Z0-9]{6}$' or p_code is null then raise exception 'bad order'; end if;
  clean := public.dk_clean_items(p_items);

  -- Someone who turned off visit counting can still order: the order is kept without a visit.
  if public.dk_touch_visit(p_visit, p_visitor, p_seconds, p_device, p_source) then v := p_visit; end if;
  -- flood guards
  if v is not null and (select count(*) from public.orders where visit_id = v) >= 20 then return; end if;
  if (select count(*) from public.orders where created_at > now() - interval '10 minutes') >= 300 then return; end if;

  wanted := array_position(array['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], lower(p_day)) - 1;

  insert into public.orders (code, visit_id, items, total, fulfilment, name, phone, ready_on)
  values (p_code, v, clean, p_total, p_fulfilment, public.dk_clean_name(p_name), public.dk_clean_phone(p_phone),
          today + (wanted - extract(dow from today)::integer + 7) % 7)
  on conflict (code) do nothing;
end $$;

-- What the website shows: open or closed, and the menu changes. Nothing private.
create or replace function public.shop_info()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('open', s.open, 'notice', s.notice,
    'dishes', (select coalesce(jsonb_agg(to_jsonb(d) - 'photo' - 'added_at' order by d.added_at, d.id), '[]') from public.dishes d))
  from public.shop_state s;
$$;
create or replace function public.dish_photo(p_id text)
returns text language sql stable security definer set search_path = '' as $$
  select photo from public.dishes where id = p_id;
$$;

-- Admin only from here down.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Approve an order (confirmed), hand it over (delivered), or mark it not paid (cancelled).
drop function if exists public.set_order_status(text, text);
create or replace function public.set_order_status(p_code text, p_status text, p_total integer default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.orders
     set status = p_status, total = coalesce(p_total, total),
         paid_at = case when p_status in ('confirmed', 'delivered') then coalesce(paid_at, now())
                        when p_status = 'cancelled' then paid_at end
   where code = p_code;
  if not found then raise exception 'That order was not found.'; end if;
end $$;

-- Record a paid order that did not come through the website.
create or replace function public.add_order(p_code text, p_items jsonb, p_total integer, p_fulfilment text, p_name text, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_code !~ '^DK-[A-Z0-9]{6}$' or p_code is null then raise exception 'bad order'; end if;
  insert into public.orders (code, items, total, fulfilment, name, phone, status, paid_at)
  values (p_code, public.dk_clean_items(p_items), p_total, p_fulfilment, public.dk_clean_name(p_name), public.dk_clean_phone(p_phone), 'confirmed', now());
end $$;

-- Start or stop taking orders, with an optional message for customers.
create or replace function public.set_shop(p_open boolean, p_notice text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.shop_state set open = p_open, notice = left(btrim(coalesce(p_notice, '')), 120), changed_at = now() where only_one;
end $$;

-- Add or change a dish. p_photo: null keeps the picture, '' goes back to the original one.
create or replace function public.save_dish(p_id text, p_name text, p_about text, p_price integer, p_drink boolean, p_pepper text,
                                            p_sold_out boolean, p_hidden boolean, p_photo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from public.dishes where id <> p_id) >= 150 then raise exception 'The menu is full.'; end if;
  insert into public.dishes as d (id, name, about, price, drink, pepper, sold_out, hidden, photo, photo_v)
  values (p_id, btrim(p_name), btrim(coalesce(p_about, '')), p_price, p_drink, btrim(coalesce(p_pepper, '')), p_sold_out, p_hidden,
          nullif(p_photo, ''), case when p_photo <> '' then v else 0 end)
  on conflict (id) do update set name = excluded.name, about = excluded.about, price = excluded.price, drink = excluded.drink,
    pepper = excluded.pepper, sold_out = excluded.sold_out, hidden = excluded.hidden,
    photo = case when p_photo is null then d.photo else excluded.photo end,
    photo_v = case when p_photo is null then d.photo_v else excluded.photo_v end;
end $$;

-- Remove a customer's name and number. Their orders stay in the sales, without a name.
create or replace function public.forget_customer(p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.orders set name = null, phone = null where phone = p_phone;
end $$;

-- Sales, orders, customers and food. Money counts approved orders only.
create or replace function public.shop()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz constant text := 'Africa/Lagos';
  today date := (now() at time zone tz)::date;
  week date := date_trunc('week', now() at time zone tz)::date;
  month date := date_trunc('month', now() at time zone tz)::date;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;

  with paid as (
    select *, (paid_at at time zone tz)::date as paid_on from public.orders where status in ('confirmed', 'delivered')
  ),
  sold as (
    select p.phone, p.paid_on, i ->> 'id' as id, (i ->> 'qty')::integer as qty from paid p, jsonb_array_elements(p.items) i
  ),
  people as (
    select phone, (array_agg(name order by created_at desc) filter (where name is not null))[1] as name,
           count(*) filter (where status in ('confirmed', 'delivered')) as orders,
           coalesce(sum(total) filter (where status in ('confirmed', 'delivered')), 0) as spent,
           count(*) filter (where status = 'sent') as waiting, max(created_at) as last_at, min(created_at) as first_at
      from public.orders where phone is not null group by phone
  ),
  list as (
    (select * from public.orders where status = 'sent' order by created_at desc limit 200)
    union all
    (select * from public.orders where status <> 'sent' order by created_at desc limit 300)
  )
  select jsonb_build_object(
    'sales', (select jsonb_build_object(
        'today', coalesce(sum(total) filter (where paid_on = today), 0), 'today_n', count(*) filter (where paid_on = today),
        'week', coalesce(sum(total) filter (where paid_on >= week), 0), 'week_n', count(*) filter (where paid_on >= week),
        'month', coalesce(sum(total) filter (where paid_on >= month), 0), 'month_n', count(*) filter (where paid_on >= month),
        'total', coalesce(sum(total), 0), 'total_n', count(*)) from paid),
    'waiting', (select jsonb_build_object('n', count(*), 'money', coalesce(sum(total), 0), 'oldest', min(created_at))
        from public.orders where status = 'sent'),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date, 'sales', (select coalesce(sum(total), 0) from paid where paid_on = d::date)) order by d)
        from generate_series((today - 13)::timestamp, today::timestamp, interval '1 day') d),
    'orders', (select coalesce(jsonb_agg(to_jsonb(l) - 'visit_id' || jsonb_build_object('times', coalesce(p.orders, 0)) order by l.created_at desc), '[]')
        from list l left join people p using (phone)),
    'customers', (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object('favourite',
          (select id from sold where sold.phone = c.phone group by id order by sum(qty) desc, id limit 1)) order by c.orders desc, c.spent desc, c.last_at desc), '[]')
        from (select * from people order by orders desc, spent desc, last_at desc limit 500) c),
    'best', (select coalesce(jsonb_agg(to_jsonb(b) order by b.qty desc, b.id), '[]')
        from (select id, sum(qty) as qty, coalesce(sum(qty) filter (where paid_on >= today - 29), 0) as recent from sold group by id) b),
    'cook', (select coalesce(jsonb_agg(to_jsonb(k) order by k.day nulls last, k.qty desc, k.id), '[]')
        from (select o.ready_on as day, i ->> 'id' as id, i ->> 'pepper' as pepper, sum((i ->> 'qty')::integer) as qty
                from public.orders o, jsonb_array_elements(o.items) i where o.status = 'confirmed' group by 1, 2, 3) k)
  ) into result;
  return result;
end $$;

create or replace function public.dashboard(p_days integer default 7)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz constant text := 'Africa/Lagos';
  days integer := least(greatest(coalesce(p_days, 7), 1), 365);
  since timestamptz := (date_trunc('day', now() at time zone tz) - make_interval(days => days - 1)) at time zone tz;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;

  with v as (
    select v.*,
      exists (select 1 from public.visits p where p.visitor_id = v.visitor_id and p.started_at < v.started_at) as returning_visitor,
      coalesce(e.viewed, false) as viewed, coalesce(e.added, false) as added, coalesce(e.checkout, false) as checkout,
      coalesce(e.n, 0) as actions, coalesce(e.dishes, 0) as dishes,
      coalesce(o.sent, false) as ordered, coalesce(o.bought, false) as bought
    from public.visits v
    left join lateral (
      select bool_or(type = 'dish_view') viewed, bool_or(type = 'add_to_cart') added, bool_or(type = 'checkout_open') checkout,
             count(*) n, count(distinct item_id) filter (where type = 'dish_view') dishes
      from public.events where visit_id = v.id) e on true
    left join lateral (
      select count(*) > 0 sent, bool_or(status in ('confirmed', 'delivered')) bought
      from public.orders where visit_id = v.id) o on true
    where v.started_at >= since
  ),
  o as (select * from public.orders where created_at >= since),
  ev as (select * from public.events where created_at >= since),
  sold as (
    select i ->> 'id' item, sum((i ->> 'qty')::integer) qty
    from o, jsonb_array_elements(o.items) i where o.status <> 'cancelled' group by 1
  ),
  seen as (
    select item_id item, count(*) filter (where type = 'dish_view') views, count(*) filter (where type = 'add_to_cart') adds
    from ev where item_id is not null group by 1
  )
  select jsonb_build_object(
    'days', days,
    'totals', (select jsonb_build_object(
        'visits', count(*), 'visitors', count(distinct visitor_id),
        'returning', count(distinct visitor_id) filter (where returning_visitor),
        'median_seconds', coalesce(percentile_cont(0.5) within group (order by active_seconds), 0)::integer,
        'left_quickly', count(*) filter (where active_seconds < 10 and actions = 0 and not ordered),
        'stayed_long', count(*) filter (where active_seconds >= 180)) from v)
      || (select jsonb_build_object(
        'orders', count(*) filter (where status <> 'cancelled'),
        'bought', count(*) filter (where status in ('confirmed', 'delivered')),
        'sales', coalesce(sum(total) filter (where status in ('confirmed', 'delivered')), 0)) from o),
    'funnel', (select jsonb_build_object(
        'visited', count(*), 'viewed', count(*) filter (where viewed), 'added', count(*) filter (where added),
        'checkout', count(*) filter (where checkout), 'ordered', count(*) filter (where ordered),
        'bought', count(*) filter (where bought)) from v),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
          'visits', (select count(*) from v where (started_at at time zone tz)::date = d::date),
          'orders', (select count(*) from o where status <> 'cancelled' and (created_at at time zone tz)::date = d::date)) order by d)
        from generate_series((since at time zone tz)::date::timestamp, (now() at time zone tz)::date::timestamp, interval '1 day') d),
    'dishes', (select coalesce(jsonb_agg(jsonb_build_object('id', item, 'views', coalesce(views, 0), 'adds', coalesce(adds, 0), 'ordered', coalesce(qty, 0))
          order by coalesce(views, 0) desc, item), '[]') from seen full join sold using (item)),
    'stay', (select jsonb_build_object(
        'under10', count(*) filter (where active_seconds < 10),
        'to30', count(*) filter (where active_seconds >= 10 and active_seconds < 30),
        'to60', count(*) filter (where active_seconds >= 30 and active_seconds < 60),
        'to180', count(*) filter (where active_seconds >= 60 and active_seconds < 180),
        'over180', count(*) filter (where active_seconds >= 180)) from v),
    'hours', (select jsonb_agg((select count(*) from v where extract(hour from started_at at time zone tz) = h) order by h)
        from generate_series(0, 23) h),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'visits', n) order by n desc, source), '[]')
        from (select source, count(*) n from v group by 1 order by 2 desc, 1 limit 8) s),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('name', device, 'visits', n) order by n desc, device), '[]')
        from (select device, count(*) n from v group by 1) s),
    'recent', (select coalesce(jsonb_agg(to_jsonb(r) order by r.started_at desc), '[]')
        from (select started_at, active_seconds, device, source, returning_visitor, dishes, added, checkout, ordered, bought
              from v order by started_at desc limit 50) r)
  ) into result;
  return result;
end $$;

-- Who may call what. Everything is refused first, then allowed one by one.
revoke execute on function
  public.dk_touch_visit(uuid, uuid, integer, text, text), public.dk_clean_items(jsonb), public.dk_clean_name(text), public.dk_clean_phone(text),
  public.track(uuid, uuid, integer, text, text, jsonb),
  public.place_order(uuid, uuid, integer, text, text, text, jsonb, integer, text, text, text, text),
  public.is_admin(), public.set_order_status(text, text, integer), public.add_order(text, jsonb, integer, text, text, text),
  public.forget_customer(text), public.shop(), public.dashboard(integer), public.shop_info(), public.dish_photo(text),
  public.set_shop(boolean, text), public.save_dish(text, text, text, integer, boolean, text, boolean, boolean, text)
from public, anon, authenticated;
grant execute on function public.track(uuid, uuid, integer, text, text, jsonb),
  public.place_order(uuid, uuid, integer, text, text, text, jsonb, integer, text, text, text, text),
  public.shop_info(), public.dish_photo(text) to anon, authenticated;
grant execute on function public.is_admin(), public.set_order_status(text, text, integer), public.add_order(text, jsonb, integer, text, text, text),
  public.forget_customer(text), public.shop(), public.dashboard(integer),
  public.set_shop(boolean, text), public.save_dish(text, text, text, integer, boolean, text, boolean, boolean, text) to authenticated;

-- Give your login access to the dashboard.
do $$
declare
  owner_email text := 'you@example.com';  -- <<< CHANGE THIS to the email you created
begin
  insert into public.admins (user_id)
  select id from auth.users where lower(email) = lower(owner_email)
  on conflict do nothing;
  if not exists (select 1 from public.admins) then
    raise exception 'No login found for %. Create it under Authentication > Users first, then put that email in this script.', owner_email;
  end if;
end $$;
