create table if not exists public.roomview_analytics_events (
  session_id uuid not null,
  event_number integer not null check (event_number between 1 and 120),
  occurred_at timestamptz not null,
  action text not null check (action in ('visit', 'room_open', 'product_open', 'purchase_click')),
  source text not null check (source in ('direct', 'youtube', 'instagram', 'naver', 'google', 'facebook', 'tiktok', 'daangn', 'campaign', 'referral')),
  campaign varchar(48) not null default '' check (campaign ~ '^[a-zA-Z0-9_.-]*$'),
  project_id varchar(96),
  product_id varchar(96),
  placement text,
  primary key (session_id, event_number),
  check (project_id is null or project_id ~ '^[a-zA-Z0-9_.-]+$'),
  check (product_id is null or product_id ~ '^[a-zA-Z0-9_.-]+$'),
  check ((action = 'visit') = (project_id is null)),
  check ((action in ('product_open', 'purchase_click')) = (product_id is not null)),
  check ((action = 'purchase_click') = (placement is not null)),
  check (placement is null or placement in ('popup', 'list'))
);

create index if not exists roomview_analytics_occurred_idx
  on public.roomview_analytics_events (occurred_at);

create table if not exists public.roomview_analytics_daily_quota (
  day date primary key,
  event_count integer not null default 0 check (event_count between 0 and 5000),
  limit_reached boolean not null default false
);

alter table public.roomview_analytics_events enable row level security;
alter table public.roomview_analytics_daily_quota enable row level security;
revoke all on public.roomview_analytics_events, public.roomview_analytics_daily_quota from public, anon, authenticated;
grant select, insert, delete on public.roomview_analytics_events to service_role;
grant select, insert, update, delete on public.roomview_analytics_daily_quota to service_role;

create or replace function public.roomview_record_event(p_event jsonb)
returns text
language plpgsql
set search_path = pg_catalog
as $$
declare
  received_at timestamptz := now();
  current_day date := (received_at at time zone 'Asia/Seoul')::date;
  new_day boolean;
  events_today integer;
  sid uuid := (p_event->>'sessionId')::uuid;
  sequence_number integer := (p_event->>'eventNumber')::integer;
begin
  insert into public.roomview_analytics_daily_quota(day)
  values (current_day) on conflict do nothing returning true into new_day;

  if new_day then
    delete from public.roomview_analytics_events
      where occurred_at < ((current_day - 29)::timestamp at time zone 'Asia/Seoul');
    delete from public.roomview_analytics_daily_quota where day < current_day - 29;
  end if;

  -- Lock the quota row so concurrent requests share the same hard limit.
  select event_count into events_today
    from public.roomview_analytics_daily_quota where day = current_day for update;

  if events_today >= 5000 then
    update public.roomview_analytics_daily_quota set limit_reached = true
      where day = current_day and not limit_reached;
    return 'limited';
  end if;

  insert into public.roomview_analytics_events
    (session_id, event_number, occurred_at, action, source, campaign, project_id, product_id, placement)
  values (sid, sequence_number, received_at, p_event->>'action', p_event->>'source', p_event->>'campaign',
    p_event->>'projectId', p_event->>'productId', p_event->>'placement')
  on conflict (session_id, event_number) do nothing;

  if not found then return 'duplicate'; end if;
  update public.roomview_analytics_daily_quota set event_count = event_count + 1 where day = current_day;
  return 'stored';
end;
$$;

create or replace function public.roomview_analytics_report(p_days integer)
returns jsonb
language sql
stable
set search_path = pg_catalog
as $$
  with date_window as (
    select (now() at time zone 'Asia/Seoul')::date as today,
           case when p_days = 30 then 30 else 7 end as days
  ), calendar as (
    select today - n as day from date_window, generate_series(0, days - 1) as n
  ), events as materialized (
    select e.*, (e.occurred_at at time zone 'Asia/Seoul')::date as day
    from public.roomview_analytics_events e, date_window w
    where e.occurred_at >= ((w.today - w.days + 1)::timestamp at time zone 'Asia/Seoul')
      and e.occurred_at < ((w.today + 1)::timestamp at time zone 'Asia/Seoul')
  ), totals as (
    select count(distinct session_id) as visits,
           count(distinct session_id) filter (where action = 'room_open') as rooms,
           count(distinct session_id) filter (where action = 'product_open') as products,
           count(distinct session_id) filter (where action = 'purchase_click') as "purchaseSessions",
           count(*) filter (where action = 'purchase_click') as "purchaseClicks"
    from events
  ), daily as (
    select c.day, count(distinct e.session_id) as visits,
           count(distinct e.session_id) filter (where action = 'room_open') as rooms,
           count(distinct e.session_id) filter (where action = 'product_open') as products,
           count(distinct e.session_id) filter (where action = 'purchase_click') as "purchaseSessions",
           count(*) filter (where action = 'purchase_click') as "purchaseClicks"
    from calendar c left join events e on e.day = c.day group by c.day
  ), channels as (
    select source, campaign, count(distinct session_id) as visits,
           count(distinct session_id) filter (where action = 'room_open') as rooms,
           count(distinct session_id) filter (where action = 'product_open') as products,
           count(distinct session_id) filter (where action = 'purchase_click') as "purchaseSessions",
           count(*) filter (where action = 'purchase_click') as "purchaseClicks"
    from events group by source, campaign
    order by "purchaseClicks" desc, visits desc, source, campaign limit 20
  ), products as (
    select project_id as "projectId", product_id as "productId",
           count(*) filter (where action = 'product_open') as views,
           count(*) filter (where placement = 'popup') as "popupClicks",
           count(*) filter (where placement = 'list') as "listClicks",
           count(*) filter (where action = 'purchase_click') as purchase_clicks
    from events where product_id is not null group by project_id, product_id
    order by purchase_clicks desc, views desc, project_id, product_id limit 20
  ), recent_sessions as (
    select session_id, max(occurred_at) as last_at,
           min(source) as source, min(campaign) as campaign
    from events group by session_id order by last_at desc, session_id limit 15
  ), recent_events as (
    select e.*, row_number() over (partition by e.session_id order by e.event_number desc) as recency
    from events e join recent_sessions s using (session_id)
  ), recent as (
    select s.session_id as "sessionId", s.last_at as "lastAt", s.source, s.campaign,
           jsonb_agg(jsonb_build_object('action', e.action, 'number', e.event_number,
                     'projectId', e.project_id, 'productId', e.product_id) order by e.event_number) as actions
    from recent_sessions s join recent_events e using (session_id) where e.recency <= 8
    group by s.session_id, s.last_at, s.source, s.campaign
  )
  select jsonb_build_object(
    'days', w.days,
    'totals', (select to_jsonb(t) from totals t),
    'daily', coalesce((select jsonb_agg(d order by d.day) from daily d), '[]'::jsonb),
    'channels', coalesce((select jsonb_agg(c order by c."purchaseClicks" desc, c.visits desc, c.source, c.campaign) from channels c), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(to_jsonb(p) - 'purchase_clicks' order by p.purchase_clicks desc, p.views desc, p."projectId", p."productId") from products p), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(r order by r."lastAt" desc, r."sessionId") from recent r), '[]'::jsonb),
    'limitReachedDays', (select count(*) from public.roomview_analytics_daily_quota q
      where q.day between w.today - w.days + 1 and w.today and q.limit_reached)
  )
  from date_window w;
$$;

revoke all on function public.roomview_record_event(jsonb), public.roomview_analytics_report(integer)
  from public, anon, authenticated;
grant execute on function public.roomview_record_event(jsonb), public.roomview_analytics_report(integer)
  to service_role;
