-- When the menus of an event are amended (pax, price, second menus, priced extra charges, or a day's menus), its amount becomes the
-- sum of ALL its menus and it is marked "amount_from_menus": its revenue then follows the menus instead of the (older) AutoCount
-- invoice. An event whose menus were never amended keeps the invoice as its revenue (the invoice also holds charges that are not
-- on the menus, e.g. transport). An event with a quotation made in the system keeps the quotation amount.
alter table public.catering_events add column if not exists amount_from_menus boolean not null default false;

create or replace function public.menus_amount(p_event uuid, p_one_day jsonb default null) returns numeric
language sql stable security definer set search_path = public as $$
  -- p_one_day: the event row (as json) when it is being changed, else it is read from the table
  with e as (
    select coalesce(p_one_day, to_jsonb(x)) j from public.catering_events x where x.id = p_event and p_one_day is null
    union all select p_one_day where p_one_day is not null
  ),
  days as (select * from public.catering_event_days d where d.catering_event_id = p_event),
  priced(x) as (
    select case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end from e, lateral (select e.j->'extra_items') t(v)
  )
  select round(
    case when exists (select 1 from days) then
      (select coalesce(sum((coalesce(d.service_pax, 0) + case when d.second_service_type is not null then coalesce(d.second_service_pax, 0) else 0 end) * coalesce(d.price_per_pax, 0)
        + (select coalesce(sum(coalesce((m->>'pax')::numeric, 0) * coalesce((m->>'pricePerMeal')::numeric, 0)), 0) from jsonb_array_elements(coalesce(d.second_menus, '[]')) m)), 0) from days d)
    else
      (select (coalesce((e.j->>'service_pax')::numeric, 0) + case when e.j->>'second_service_type' is not null then coalesce((e.j->>'second_service_pax')::numeric, 0) else 0 end)
              * coalesce((e.j->>'price_per_pax')::numeric, 0)
        + (select coalesce(sum(coalesce((m->>'pax')::numeric, 0) * coalesce((m->>'pricePerMeal')::numeric, 0)), 0)
             from jsonb_array_elements(case when jsonb_typeof(e.j->'second_menus') = 'array' then e.j->'second_menus' else '[]' end) m)
       from e)
    end
    + (select coalesce(sum(coalesce((i->>'quantity')::numeric, 0) * coalesce((i->>'unitPrice')::numeric, 0)), 0) from priced, jsonb_array_elements(priced.x) i)
  , 2);
$$;

create or replace function public.catering_events_amount_from_menus() returns trigger
language plpgsql security definer set search_path = public as $$
declare t numeric;
begin
  if exists (select 1 from public.quotations q where q.catering_event_id = new.id) then return new; end if;
  if old.service_pax is distinct from new.service_pax or old.second_service_type is distinct from new.second_service_type
     or old.second_service_pax is distinct from new.second_service_pax or old.price_per_pax is distinct from new.price_per_pax
     or old.second_menus is distinct from new.second_menus or coalesce(old.extra_items, '[]') is distinct from coalesce(new.extra_items, '[]') then
    t := public.menus_amount(new.id, to_jsonb(new));
    if t > 0 then
      new.total_amount := t;
      new.amount_from_menus := true;
    end if;
  elsif old.total_amount is distinct from new.total_amount and auth.uid() is not null then
    -- the amount itself amended by a person: it is the event's revenue from now on
    new.amount_from_menus := true;
  end if;
  return new;
end $$;

drop trigger if exists catering_events_amount_from_menus on public.catering_events;
create trigger catering_events_amount_from_menus before update on public.catering_events
  for each row execute function public.catering_events_amount_from_menus();

create or replace function public.catering_event_days_amount() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
  t numeric;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if tg_op = 'UPDATE' and old.service_pax is not distinct from new.service_pax and old.second_service_type is not distinct from new.second_service_type
     and old.second_service_pax is not distinct from new.second_service_pax and old.price_per_pax is not distinct from new.price_per_pax
     and old.second_menus is not distinct from new.second_menus then
    return null;
  end if;
  if exists (select 1 from public.quotations q where q.catering_event_id = r.catering_event_id) then return null; end if;
  t := public.menus_amount(r.catering_event_id);
  if t > 0 then
    update public.catering_events set total_amount = t, amount_from_menus = true
     where id = r.catering_event_id and (total_amount is distinct from t or not amount_from_menus);
  end if;
  return null;
end $$;

drop trigger if exists catering_event_days_amount on public.catering_event_days;
create trigger catering_event_days_amount after insert or update or delete on public.catering_event_days
  for each row execute function public.catering_event_days_amount();

-- events whose amount already is the sum of all their menus (e.g. amended today) follow their menus from now on
update public.catering_events e set amount_from_menus = true
 where not e.amount_from_menus and e.total_amount > 0 and public.menus_amount(e.id) = e.total_amount
   and not exists (select 1 from public.quotations q where q.catering_event_id = e.id);
