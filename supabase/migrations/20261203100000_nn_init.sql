-- NumNum Stays: site content, admin logins, enquiries and visit analytics.
--
-- This database is shared with other apps, so everything here is prefixed:
-- tables and functions start with nn_, photos live in the nn-photos bucket,
-- and internal tables sit in the nn_private schema (not exposed by the API).

create schema if not exists nn_private;
revoke all on schema nn_private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------

create table public.nn_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null default '' check (length(name) <= 80),
  created_at timestamptz not null default now()
);

create function public.nn_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.nn_admins where user_id = (select auth.uid()));
$$;

grant execute on function public.nn_is_admin() to anon, authenticated, service_role;

create function public.nn_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Content: categories, stays, photos, page text
-- ---------------------------------------------------------------------------

create table public.nn_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title text not null check (length(title) between 1 and 80),
  intro text not null default '' check (length(intro) <= 400),
  -- How the cards are laid out: large (two big cards a row), mixed (two big, then three a row), grid (three a row).
  layout text not null default 'grid' check (layout in ('large', 'mixed', 'grid')),
  in_menu boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger nn_categories_touch before update on public.nn_categories
  for each row execute function public.nn_touch();

create table public.nn_stays (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  -- Earlier slugs, so old links redirect after a rename.
  old_slugs text[] not null default '{}',
  category_id uuid references public.nn_categories (id) on delete set null,
  position int not null default 0,
  published boolean not null default false,
  unit text not null default '' check (length(unit) <= 12),
  name text not null check (length(name) between 1 and 60),
  type text not null default '' check (length(type) <= 30),
  tagline text not null default '' check (length(tagline) <= 240),
  description text not null default '' check (length(description) <= 3000),
  guests int not null default 2 check (guests between 1 and 50),
  bedrooms text not null default '' check (length(bedrooms) <= 80),
  beds text not null default '' check (length(beds) <= 80),
  bathrooms text not null default '' check (length(bathrooms) <= 80),
  floor text not null default '' check (length(floor) <= 80),
  parking text not null default '' check (length(parking) <= 80),
  highlights text[] not null default '{}',
  notes text[] not null default '{}',
  airbnb_url text not null default '' check (length(airbnb_url) <= 300),
  -- Photo ids for the mosaic at the top of the stay page, in order.
  featured uuid[] not null default '{}',
  -- Storage path of the 1200 x 630 link preview image.
  share_image text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index nn_stays_category_position on public.nn_stays (category_id, position);

create function public.nn_stays_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.slug is distinct from old.slug then
    new.old_slugs := array_append(array_remove(array_remove(new.old_slugs, new.slug), old.slug), old.slug);
  end if;
  return new;
end;
$$;

create trigger nn_stays_before_update before update on public.nn_stays
  for each row execute function public.nn_stays_before_update();

create table public.nn_photos (
  id uuid primary key default gen_random_uuid(),
  stay_id uuid not null references public.nn_stays (id) on delete cascade,
  position int not null default 0,
  -- Files are <path>-480.<ext>, <path>-960.<ext> and <path>-1600.<ext> in the nn-photos bucket.
  path text not null check (length(path) <= 200),
  ext text not null default 'webp' check (ext in ('webp', 'jpg')),
  width int not null check (width > 0),
  height int not null check (height > 0),
  blur text not null default '' check (length(blur) <= 2000),
  alt text not null default '' check (length(alt) <= 200),
  created_at timestamptz not null default now()
);

create index nn_photos_stay_position on public.nn_photos (stay_id, position);

create function public.nn_photos_after_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.nn_stays
  set featured = array_remove(featured, old.id)
  where id = old.stay_id and old.id = any (featured);
  return old;
end;
$$;

create trigger nn_photos_after_delete after delete on public.nn_photos
  for each row execute function public.nn_photos_after_delete();

-- Page text and business details, one row per section (business, home, about, ...).
create table public.nn_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create trigger nn_settings_touch before update on public.nn_settings
  for each row execute function public.nn_touch();

-- Settings only admins and the edge functions can read.
create table public.nn_config (
  id int primary key default 1 check (id = 1),
  notify_emails text[] not null default '{}',
  email_from text not null default '',
  site_url text not null default '',
  updated_at timestamptz not null default now()
);

create trigger nn_config_touch before update on public.nn_config
  for each row execute function public.nn_touch();

-- ---------------------------------------------------------------------------
-- Enquiries from the website form (inserted by the nn-enquiry edge function)
-- ---------------------------------------------------------------------------

create table public.nn_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  stay_id uuid references public.nn_stays (id) on delete set null,
  stay_name text not null default '',
  name text not null check (length(name) between 1 and 80),
  phone text not null default '' check (length(phone) <= 30),
  email text not null default '' check (length(email) <= 120),
  check_in date,
  check_out date,
  guests int check (guests between 1 and 50),
  message text not null default '' check (length(message) <= 2000),
  status text not null default 'new' check (status in ('new', 'done')),
  email_sent boolean not null default false,
  ip_hash text not null default ''
);

create index nn_enquiries_created on public.nn_enquiries (created_at desc);
create index nn_enquiries_ip on public.nn_enquiries (ip_hash, created_at);

-- Used by the edge functions to slow down repeated requests (password resets).
create table public.nn_rate_limits (
  key text not null,
  created_at timestamptz not null default now()
);

create index nn_rate_limits_key on public.nn_rate_limits (key, created_at);

-- ---------------------------------------------------------------------------
-- Visit analytics: no cookies. Visitors are a salted hash of IP and browser
-- that changes every day, so nobody can be followed across days.
-- ---------------------------------------------------------------------------

create table public.nn_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  type text not null,
  path text not null default '',
  stay text not null default '',
  referrer text not null default '',
  visitor text not null default '',
  country text not null default '',
  device text not null default '',
  browser text not null default '',
  os text not null default '',
  utm_source text not null default '',
  utm_medium text not null default '',
  utm_campaign text not null default ''
);

create index nn_events_created on public.nn_events (created_at);

create table nn_private.salts (
  day date primary key,
  salt text not null
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.nn_admins enable row level security;
alter table public.nn_categories enable row level security;
alter table public.nn_stays enable row level security;
alter table public.nn_photos enable row level security;
alter table public.nn_settings enable row level security;
alter table public.nn_config enable row level security;
alter table public.nn_enquiries enable row level security;
alter table public.nn_rate_limits enable row level security;
alter table public.nn_events enable row level security;

create policy "nn_admins read" on public.nn_admins
  for select to authenticated using ((select public.nn_is_admin()));
create policy "nn_admins update own" on public.nn_admins
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "nn_categories read" on public.nn_categories
  for select to anon, authenticated using (true);
create policy "nn_categories insert" on public.nn_categories
  for insert to authenticated with check ((select public.nn_is_admin()));
create policy "nn_categories update" on public.nn_categories
  for update to authenticated using ((select public.nn_is_admin())) with check ((select public.nn_is_admin()));
create policy "nn_categories delete" on public.nn_categories
  for delete to authenticated using ((select public.nn_is_admin()));

create policy "nn_stays read" on public.nn_stays
  for select to anon, authenticated using (published or (select public.nn_is_admin()));
create policy "nn_stays insert" on public.nn_stays
  for insert to authenticated with check ((select public.nn_is_admin()));
create policy "nn_stays update" on public.nn_stays
  for update to authenticated using ((select public.nn_is_admin())) with check ((select public.nn_is_admin()));
create policy "nn_stays delete" on public.nn_stays
  for delete to authenticated using ((select public.nn_is_admin()));

create policy "nn_photos read" on public.nn_photos
  for select to anon, authenticated using (
    (select public.nn_is_admin())
    or exists (select 1 from public.nn_stays s where s.id = stay_id and s.published)
  );
create policy "nn_photos insert" on public.nn_photos
  for insert to authenticated with check ((select public.nn_is_admin()));
create policy "nn_photos update" on public.nn_photos
  for update to authenticated using ((select public.nn_is_admin())) with check ((select public.nn_is_admin()));
create policy "nn_photos delete" on public.nn_photos
  for delete to authenticated using ((select public.nn_is_admin()));

create policy "nn_settings read" on public.nn_settings
  for select to anon, authenticated using (true);
create policy "nn_settings insert" on public.nn_settings
  for insert to authenticated with check ((select public.nn_is_admin()));
create policy "nn_settings update" on public.nn_settings
  for update to authenticated using ((select public.nn_is_admin())) with check ((select public.nn_is_admin()));

create policy "nn_config read" on public.nn_config
  for select to authenticated using ((select public.nn_is_admin()));
create policy "nn_config update" on public.nn_config
  for update to authenticated using ((select public.nn_is_admin())) with check ((select public.nn_is_admin()));

create policy "nn_enquiries read" on public.nn_enquiries
  for select to authenticated using ((select public.nn_is_admin()));
create policy "nn_enquiries update" on public.nn_enquiries
  for update to authenticated using ((select public.nn_is_admin())) with check ((select public.nn_is_admin()));
create policy "nn_enquiries delete" on public.nn_enquiries
  for delete to authenticated using ((select public.nn_is_admin()));

create policy "nn_events read" on public.nn_events
  for select to authenticated using ((select public.nn_is_admin()));
create policy "nn_events delete" on public.nn_events
  for delete to authenticated using ((select public.nn_is_admin()));

-- nn_rate_limits has no policies: only the edge functions (service role) use it.

-- ---------------------------------------------------------------------------
-- Photo storage: public to read, admins to write
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nn-photos', 'nn-photos', true, 5242880, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy "nn-photos admin read" on storage.objects
  for select to authenticated using (bucket_id = 'nn-photos' and (select public.nn_is_admin()));
create policy "nn-photos admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'nn-photos' and (select public.nn_is_admin()));
create policy "nn-photos admin update" on storage.objects
  for update to authenticated using (bucket_id = 'nn-photos' and (select public.nn_is_admin()));
create policy "nn-photos admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'nn-photos' and (select public.nn_is_admin()));

-- ---------------------------------------------------------------------------
-- API functions
-- ---------------------------------------------------------------------------

-- Everything the public website shows, in one call. Only published stays in a category.
create function public.nn_public_content()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'settings', coalesce((select json_object_agg(key, value) from public.nn_settings), '{}'::json),
    'categories', coalesce((
      select json_agg(json_build_object(
        'id', c.id, 'slug', c.slug, 'title', c.title, 'intro', c.intro,
        'layout', c.layout, 'inMenu', c.in_menu
      ) order by c.position, c.created_at)
      from public.nn_categories c
    ), '[]'::json),
    'stays', coalesce((
      select json_agg(json_build_object(
        'id', s.id, 'slug', s.slug, 'oldSlugs', s.old_slugs, 'categoryId', s.category_id,
        'unit', s.unit, 'name', s.name, 'type', s.type, 'tagline', s.tagline,
        'description', s.description, 'guests', s.guests, 'bedrooms', s.bedrooms,
        'beds', s.beds, 'bathrooms', s.bathrooms, 'floor', s.floor, 'parking', s.parking,
        'highlights', s.highlights, 'notes', s.notes, 'airbnbUrl', s.airbnb_url,
        'featured', s.featured, 'shareImage', s.share_image, 'updatedAt', s.updated_at,
        'photos', coalesce((
          select json_agg(json_build_object(
            'id', p.id, 'path', p.path, 'ext', p.ext, 'width', p.width,
            'height', p.height, 'blur', p.blur, 'alt', p.alt
          ) order by p.position, p.created_at)
          from public.nn_photos p
          where p.stay_id = s.id
        ), '[]'::json)
      ) order by c.position, c.created_at, s.position, s.created_at)
      from public.nn_stays s
      join public.nn_categories c on c.id = s.category_id
      where s.published
    ), '[]'::json)
  );
$$;

grant execute on function public.nn_public_content() to anon, authenticated;

-- Records one page view or tap from the website.
create function public.nn_track(
  p_type text,
  p_path text,
  p_referrer text default '',
  p_utm_source text default '',
  p_utm_medium text default '',
  p_utm_campaign text default ''
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  headers json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ua text := left(coalesce(headers ->> 'user-agent', ''), 400);
  ip text := trim(coalesce(
    nullif(split_part(coalesce(headers ->> 'x-forwarded-for', ''), ',', 1), ''),
    headers ->> 'cf-connecting-ip',
    headers ->> 'x-real-ip',
    ''
  ));
  today date := (now() at time zone 'Asia/Kolkata')::date;
  day_salt text;
  kind text := lower(left(coalesce(p_type, ''), 20));
  page text := left(coalesce(p_path, ''), 200);
  ref text := lower(coalesce(substring(coalesce(p_referrer, '') from '^https?://([^/:?#]+)'), ''));
begin
  if kind not in ('view', 'whatsapp', 'call', 'airbnb', 'email', 'directions', 'instagram') then
    return;
  end if;
  if page !~ '^/' or page ~ '^/(admin|api)(/|$)' then
    return;
  end if;
  if ua = '' or ua ~* '(bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|pingdom|uptime|monitor|facebookexternalhit|python|curl|wget|httpclient|okhttp|java/|go-http)' then
    return;
  end if;

  select s.salt into day_salt from nn_private.salts s where s.day = today;
  if day_salt is null then
    insert into nn_private.salts (day, salt)
    values (today, encode(extensions.gen_random_bytes(16), 'hex'))
    on conflict (day) do nothing;
    select s.salt into day_salt from nn_private.salts s where s.day = today;
    delete from nn_private.salts where day < today - 1;
  end if;

  insert into public.nn_events (
    type, path, stay, referrer, visitor, country, device, browser, os,
    utm_source, utm_medium, utm_campaign
  ) values (
    kind,
    page,
    coalesce(substring(page from '^/stays/([a-z0-9-]+)'), ''),
    left(regexp_replace(ref, '^www\.', ''), 100),
    left(encode(extensions.digest(day_salt || '|' || ip || '|' || ua, 'sha256'), 'hex'), 16),
    upper(left(coalesce(headers ->> 'cf-ipcountry', ''), 2)),
    case
      when ua ~* '(ipad|tablet)' or (ua ~* 'android' and ua !~* 'mobile') then 'tablet'
      when ua ~* '(mobi|iphone|ipod|android)' then 'mobile'
      else 'desktop'
    end,
    case
      when ua ~* 'instagram' then 'Instagram'
      when ua ~* '(fban|fbav)' then 'Facebook'
      when ua ~* '(edg/|edge/|edga/|edgios/)' then 'Edge'
      when ua ~* '(opr/|opera)' then 'Opera'
      when ua ~* 'samsungbrowser' then 'Samsung Internet'
      when ua ~* '(chrome|crios)' then 'Chrome'
      when ua ~* '(firefox|fxios)' then 'Firefox'
      when ua ~* 'safari' then 'Safari'
      else 'Other'
    end,
    case
      when ua ~* '(iphone|ipad|ipod)' then 'iOS'
      when ua ~* 'android' then 'Android'
      when ua ~* 'windows' then 'Windows'
      when ua ~* 'mac os' then 'macOS'
      when ua ~* '(cros|linux)' then 'Linux'
      else 'Other'
    end,
    left(coalesce(p_utm_source, ''), 60),
    left(coalesce(p_utm_medium, ''), 60),
    left(coalesce(p_utm_campaign, ''), 60)
  );

  -- Keep about 13 months of history.
  if random() < 0.001 then
    delete from public.nn_events where created_at < now() - interval '400 days';
  end if;
end;
$$;

grant execute on function public.nn_track(text, text, text, text, text, text) to anon, authenticated;

-- Totals, a daily series and breakdowns for the admin analytics page. Days are in India time.
create function public.nn_analytics_summary(p_from date, p_to date)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  span int := greatest(p_to - p_from + 1, 1);
  from_ts timestamptz := (p_from::timestamp at time zone 'Asia/Kolkata');
  to_ts timestamptz := ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');
  prev_from_ts timestamptz := ((p_from - span)::timestamp at time zone 'Asia/Kolkata');
  result json;
begin
  if not public.nn_is_admin() then
    raise exception 'Only admins can read analytics' using errcode = '42501';
  end if;
  if p_to < p_from or span > 400 then
    raise exception 'Pick a range of up to 400 days';
  end if;

  with ev as (
    select e.*, (e.created_at at time zone 'Asia/Kolkata')::date as day
    from public.nn_events e
    where e.created_at >= prev_from_ts and e.created_at < to_ts
  ),
  cur as (select * from ev where created_at >= from_ts),
  prev as (select * from ev where created_at < from_ts),
  -- Each visitor's first view of the day says where they came from.
  arrivals as (
    select distinct on (day, visitor) day, visitor, referrer, utm_source, utm_campaign, device, browser, os, country
    from cur
    where type = 'view'
    order by day, visitor, created_at
  )
  select json_build_object(
    'current', (
      select json_build_object(
        'views', count(*) filter (where type = 'view'),
        'visitors', count(distinct (day, visitor)) filter (where type = 'view'),
        'whatsapp', count(*) filter (where type = 'whatsapp'),
        'call', count(*) filter (where type = 'call'),
        'airbnb', count(*) filter (where type = 'airbnb'),
        'email', count(*) filter (where type = 'email'),
        'directions', count(*) filter (where type = 'directions'),
        'instagram', count(*) filter (where type = 'instagram'),
        'enquiries', (
          select count(*) from public.nn_enquiries q
          where q.created_at >= from_ts and q.created_at < to_ts
        )
      )
      from cur
    ),
    'previous', (
      select json_build_object(
        'views', count(*) filter (where type = 'view'),
        'visitors', count(distinct (day, visitor)) filter (where type = 'view'),
        'whatsapp', count(*) filter (where type = 'whatsapp'),
        'call', count(*) filter (where type = 'call'),
        'airbnb', count(*) filter (where type = 'airbnb'),
        'email', count(*) filter (where type = 'email'),
        'directions', count(*) filter (where type = 'directions'),
        'instagram', count(*) filter (where type = 'instagram'),
        'enquiries', (
          select count(*) from public.nn_enquiries q
          where q.created_at >= prev_from_ts and q.created_at < from_ts
        )
      )
      from prev
    ),
    'daily', (
      select coalesce(json_agg(json_build_object(
        'day', d.day,
        'views', coalesce(v.views, 0),
        'visitors', coalesce(v.visitors, 0),
        'taps', coalesce(v.taps, 0)
      ) order by d.day), '[]'::json)
      from (select generate_series(p_from::timestamp, p_to::timestamp, interval '1 day')::date as day) d
      left join (
        select day,
          count(*) filter (where type = 'view') as views,
          count(distinct visitor) filter (where type = 'view') as visitors,
          count(*) filter (where type in ('whatsapp', 'call')) as taps
        from cur
        group by day
      ) v on v.day = d.day
    ),
    'pages', (
      select coalesce(json_agg(x), '[]'::json) from (
        select path, count(*) as views, count(distinct (day, visitor)) as visitors
        from cur where type = 'view'
        group by path order by views desc, path limit 15
      ) x
    ),
    'stays', (
      select coalesce(json_agg(x), '[]'::json) from (
        select stay as slug,
          count(*) filter (where type = 'view') as views,
          count(distinct (day, visitor)) filter (where type = 'view') as visitors,
          count(*) filter (where type in ('whatsapp', 'call')) as taps,
          count(*) filter (where type = 'airbnb') as airbnb
        from cur where stay <> ''
        group by stay order by views desc, slug
      ) x
    ),
    'referrers', (
      select coalesce(json_agg(x), '[]'::json) from (
        select referrer as name, count(*) as visitors
        from arrivals group by referrer order by visitors desc, name limit 12
      ) x
    ),
    'campaigns', (
      select coalesce(json_agg(x), '[]'::json) from (
        select utm_source as source, utm_campaign as campaign, count(*) as visitors
        from arrivals where utm_source <> ''
        group by utm_source, utm_campaign order by visitors desc limit 12
      ) x
    ),
    'devices', (
      select coalesce(json_agg(x), '[]'::json) from (
        select device as name, count(*) as visitors from arrivals group by device order by visitors desc
      ) x
    ),
    'browsers', (
      select coalesce(json_agg(x), '[]'::json) from (
        select browser as name, count(*) as visitors from arrivals group by browser order by visitors desc limit 8
      ) x
    ),
    'countries', (
      select coalesce(json_agg(x), '[]'::json) from (
        select country as name, count(*) as visitors from arrivals where country <> ''
        group by country order by visitors desc limit 12
      ) x
    )
  ) into result;

  return result;
end;
$$;

revoke execute on function public.nn_analytics_summary(date, date) from public, anon;
grant execute on function public.nn_analytics_summary(date, date) to authenticated;

-- Sets the order of stays, categories or photos to the order of the ids given.
create function public.nn_reorder(p_kind text, p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.nn_is_admin() then
    raise exception 'Only admins can reorder' using errcode = '42501';
  end if;
  if p_kind = 'stays' then
    update public.nn_stays t set position = o.ord::int - 1
    from unnest(p_ids) with ordinality as o (id, ord) where t.id = o.id;
  elsif p_kind = 'categories' then
    update public.nn_categories t set position = o.ord::int - 1
    from unnest(p_ids) with ordinality as o (id, ord) where t.id = o.id;
  elsif p_kind = 'photos' then
    update public.nn_photos t set position = o.ord::int - 1
    from unnest(p_ids) with ordinality as o (id, ord) where t.id = o.id;
  else
    raise exception 'Unknown list %', p_kind;
  end if;
end;
$$;

revoke execute on function public.nn_reorder(text, uuid[]) from public, anon;
grant execute on function public.nn_reorder(text, uuid[]) to authenticated;

-- For the nn-admin edge function: finds a login by email.
create function public.nn_user_id_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1;
$$;

revoke execute on function public.nn_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.nn_user_id_by_email(text) to service_role;
