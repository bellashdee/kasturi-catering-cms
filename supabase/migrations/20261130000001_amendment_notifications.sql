-- Ms. Nabilah is told whenever somebody else (e.g. a sales agent) amends an event or a quotation request: a notification in the bell
-- (kept until read) and on her phone. Changes made by the system itself (no signed-in person) are not reported. Only additions.

-- who is told (Ms. Nabilah; more people can be added to this list)
create table if not exists public.amendment_watchers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.amendment_watchers enable row level security;
insert into public.amendment_watchers (user_id) values ('296343b8-f5a1-4226-9d0c-41c75c99bf2a') on conflict do nothing;

create or replace function public.amend_line(label text, a anyelement, b anyelement) returns text
language sql immutable as $$
  select case when a is distinct from b then label || ': ' || coalesce(a::text, '—') || ' → ' || coalesce(b::text, '—') end;
$$;

-- one notification per watcher (not the person who made the change), at most one per record per minute (a Save that writes several
-- rows tells once); a new one also goes to the phone
create or replace function public.notify_amendment(p_company uuid, p_item_type text, p_item_id uuid, p_title text, p_body text, p_href text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  actor uuid := auth.uid();
  w uuid;
  n int;
  told uuid[] := '{}';
  u text;
  s text;
begin
  if actor is null then return; end if;
  for w in select user_id from public.amendment_watchers where user_id <> actor loop
    insert into public.priority_notifications (user_id, company_id, item_type, item_id, period_key, severity, title, body, href)
    values (w, p_company, p_item_type, p_item_id::text, to_char(now() at time zone 'Asia/Kuala_Lumpur', 'YYYY-MM-DD HH24:MI'), 'warning', left(p_title, 300), left(p_body, 600), p_href)
    on conflict (user_id, item_type, item_id, period_key) do nothing;
    get diagnostics n = row_count;
    if n > 0 then told := told || w; end if;
  end loop;
  if array_length(told, 1) is null then return; end if;
  select value into u from public.push_settings where key = 'url';
  select value into s from public.push_settings where key = 'secret';
  if u is null or s is null then return; end if;
  begin
    perform net.http_post(
      url := u,
      body := jsonb_build_object('table', 'amendment', 'op', 'INSERT', 'record', jsonb_build_object('user_ids', to_jsonb(told), 'title', left(p_title, 120), 'body', left(p_body, 240), 'url', p_href, 'tag', p_item_type || '-' || p_item_id)),
      headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', s)
    );
  exception when others then null;
  end;
end $$;

create or replace function public.actor_name() returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(full_name), ''), 'Someone') from public.profiles where id = auth.uid();
$$;

-- an event amended
create or replace function public.catering_events_amended() returns trigger language plpgsql security definer set search_path = public as $$
declare
  changes text;
  who text;
begin
  if auth.uid() is null then return null; end if;
  changes := concat_ws('; ',
    public.amend_line('Name', old.event_name, new.event_name),
    public.amend_line('Date', old.event_date, new.event_date),
    public.amend_line('End date', old.end_date, new.end_date),
    public.amend_line('Event time', left(old.event_time::text, 5), left(new.event_time::text, 5)),
    public.amend_line('Set-up time', left(old.setup_time::text, 5), left(new.setup_time::text, 5)),
    public.amend_line('Venue', old.location, new.location),
    public.amend_line('Pax', old.pax_count, new.pax_count),
    public.amend_line('Amount (RM)', old.total_amount, new.total_amount),
    public.amend_line('Price per pax', old.price_per_pax, new.price_per_pax),
    public.amend_line('Status', old.status::text, new.status::text),
    public.amend_line('Type', old.event_type, new.event_type),
    public.amend_line('Service', old.service_type, new.service_type),
    public.amend_line('Second service pax', old.second_service_pax, new.second_service_pax),
    public.amend_line('AutoCount quotation', old.autocount_quotation_no, new.autocount_quotation_no),
    public.amend_line('AutoCount invoice', old.autocount_invoice_no, new.autocount_invoice_no),
    case when old.customer_id is distinct from new.customer_id then 'Customer changed' end,
    case when old.menu_description is distinct from new.menu_description then 'Menu changed' end,
    case when old.remarks is distinct from new.remarks then 'Remarks changed' end
  );
  if changes = '' then return null; end if;
  who := public.actor_name();
  perform public.notify_amendment(new.company_id, 'event_amended', new.id,
    'Event amended by ' || who || ': ' || new.event_name || coalesce(' (' || new.event_reference || ')', ''),
    changes, '/catering/' || new.id);
  return null;
end $$;
drop trigger if exists catering_events_amended on public.catering_events;
create trigger catering_events_amended after update on public.catering_events for each row execute function public.catering_events_amended();

-- a day of a many-day event amended / added / removed
create or replace function public.catering_event_days_amended() returns trigger language plpgsql security definer set search_path = public as $$
declare
  r record;
  ev record;
  changes text;
begin
  if auth.uid() is null then return null; end if;
  r := case when tg_op = 'DELETE' then old else new end;
  select id, company_id, event_name, event_reference into ev from public.catering_events where id = r.catering_event_id;
  if ev.id is null then return null; end if;
  if tg_op = 'UPDATE' then
    changes := concat_ws('; ',
      public.amend_line('Date', old.day_date, new.day_date),
      public.amend_line('Event time', left(old.event_time::text, 5), left(new.event_time::text, 5)),
      public.amend_line('Set-up time', left(old.setup_time::text, 5), left(new.setup_time::text, 5)),
      public.amend_line('Pax', old.service_pax, new.service_pax),
      public.amend_line('Second service pax', old.second_service_pax, new.second_service_pax),
      public.amend_line('Service', old.service_type, new.service_type),
      public.amend_line('Price per pax', old.price_per_pax, new.price_per_pax),
      case when old.menu_details is distinct from new.menu_details then 'Menu changed' end,
      case when old.meal_types is distinct from new.meal_types then 'Meals changed' end,
      case when old.remarks is distinct from new.remarks then 'Remarks changed' end
    );
    if changes = '' then return null; end if;
    changes := 'Day ' || new.day_date || ': ' || changes;
  elsif tg_op = 'INSERT' then
    changes := 'Days / menu updated (day ' || new.day_date || ')';
  else
    changes := 'A day was removed (' || old.day_date || ')';
  end if;
  perform public.notify_amendment(ev.company_id, 'event_amended', ev.id,
    'Event amended by ' || public.actor_name() || ': ' || ev.event_name || coalesce(' (' || ev.event_reference || ')', ''),
    changes, '/catering/' || ev.id);
  return null;
end $$;
drop trigger if exists catering_event_days_amended on public.catering_event_days;
create trigger catering_event_days_amended after insert or update or delete on public.catering_event_days for each row execute function public.catering_event_days_amended();

-- a quotation request amended (its event details, days, menu or pax; not the tracking done by the office)
create or replace function public.quotation_requests_amended() returns trigger language plpgsql security definer set search_path = public as $$
declare
  changes text;
begin
  if auth.uid() is null then return null; end if;
  changes := concat_ws('; ',
    public.amend_line('Event name', old.event_name, new.event_name),
    public.amend_line('Customer', old.customer_name, new.customer_name),
    public.amend_line('Type', old.event_type, new.event_type),
    public.amend_line('Location', old.location, new.location),
    public.amend_line('PIC', old.pic_name, new.pic_name),
    case when old.days is distinct from new.days then 'Days / menu / pax changed' end,
    case when old.extra_items is distinct from new.extra_items then 'Extra items changed' end,
    case when old.additional is distinct from new.additional or old.requirements is distinct from new.requirements then 'Requirements changed' end,
    case when old.remarks is distinct from new.remarks then 'Remarks changed' end
  );
  if changes = '' then return null; end if;
  perform public.notify_amendment(new.company_id, 'quotation_request_amended', new.id,
    'Quotation request amended by ' || public.actor_name() || ': ' || coalesce(new.request_code || ' ', '') || coalesce(new.event_name, ''),
    changes, '/catering/quotation-requests/' || new.id);
  return null;
end $$;
drop trigger if exists quotation_requests_amended on public.quotation_requests;
create trigger quotation_requests_amended after update on public.quotation_requests for each row execute function public.quotation_requests_amended();
