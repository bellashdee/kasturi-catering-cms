-- Data repair (run 2026-11-30): second menus that the event form had written into remarks are moved into second_menus, and
-- empty event totals are filled from the menus (pax x price + second menus). Only empty totals and events without a quotation;
-- copies kept in backup_20261130_events_second_menu_remarks and backup_20261130_events_empty_total. Safe to run again.
create or replace function pg_temp.hhmm(t text) returns text language plpgsql as $$
declare m text[];
begin
  if t is null then return null; end if;
  m := regexp_match(trim(t), '^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$');
  if m is null then return null; end if;
  if m[3] is null then return lpad(m[1],2,'0')||':'||m[2]; end if;
  return lpad(((m[1]::int % 12) + case when upper(m[3])='PM' then 12 else 0 end)::text,2,'0')||':'||m[2];
end $$;
create or replace function pg_temp.parse_sm(r text) returns jsonb language plpgsql as $$
declare
  parts text[]; rest text; menus jsonb := '[]'; p text; menu text; tail text; lines text[]; ln text; i int; k text; v text;
  meal jsonb := '{"Breakfast":"breakfast","Morning Tea":"morning_tea","Morning Break":"morning_break","Brunch":"brunch","Lunch":"lunch","Afternoon Tea":"afternoon_tea","Tea Break":"tea_break","Hi-Tea":"hi_tea","Dinner":"dinner","Supper":"supper","Refreshment":"refreshment","Buffet":"buffet","Packed Meal":"packed_meal","Plated Meal":"plated_meal"}';
  svc jsonb := '{"Buffet":"buffet","Buffet Pack":"buffet_pack","Cocktail / Canapé":"cocktail_canape","Dome Set":"dome_set","Live Cooking Station":"live_cooking_station","Pack Food":"pack_food","Preplated":"pre_plated","Serve":"hidang"}';
  c jsonb; leftovers text[] := '{}'; done boolean;
begin
  parts := regexp_split_to_array(r, 'Second menu(?: [0-9]+)? \(offered to the customer; its amount is included in the total\):\n');
  if array_length(parts,1) < 2 then return null; end if;
  if trim(parts[1]) <> '' then leftovers := leftovers || trim(parts[1]); end if;
  for n in 2..array_length(parts,1) loop
    p := parts[n];
    if left(p,6) <> 'Menu: ' or position(E'\nQty pax: ' in p) = 0 then return null; end if;
    menu := trim(substr(p, 7, position(E'\nQty pax: ' in p) - 7));
    tail := substr(p, position(E'\nQty pax: ' in p) + 1);
    lines := string_to_array(tail, E'\n');
    c := jsonb_build_object('menu', menu, 'mealTypes', '[]'::jsonb, 'serviceType', '');
    done := false; i := 1;
    while i <= coalesce(array_length(lines,1),0) and not done loop
      ln := lines[i];
      k := split_part(ln, ': ', 1); v := trim(substr(ln, length(k) + 3));
      if k = 'Qty pax' then if v ~ '^\d+$' then c := c || jsonb_build_object('pax', v::int); end if;
      elsif k = 'Meal type' then
        c := c || jsonb_build_object('mealTypes', coalesce((select jsonb_agg(meal->>trim(x)) from unnest(string_to_array(v, ',')) x where meal ? trim(x)), '[]'));
      elsif k = 'Service type' then c := c || jsonb_build_object('serviceType', coalesce(svc->>v, ''));
      elsif k = 'Price / meal' then if v ~ '^RM [0-9.]+$' then c := c || jsonb_build_object('pricePerMeal', replace(v,'RM ','')::numeric); end if;
      elsif k = 'Set-up time' then c := c || jsonb_build_object('setupTime', pg_temp.hhmm(v));
      elsif k = 'Event time' then c := c || jsonb_build_object('eventTime', pg_temp.hhmm(v));
      elsif k = 'Event end time' then c := c || jsonb_build_object('endTime', pg_temp.hhmm(v));
      else done := true; i := i - 1;
      end if;
      i := i + 1;
    end loop;
    menus := menus || jsonb_strip_nulls(c);
    rest := trim(array_to_string(lines[i:], E'\n'));
    if rest <> '' then leftovers := leftovers || rest; end if;
  end loop;
  return jsonb_build_object('menus', menus, 'rest', nullif(array_to_string(leftovers, E'\n\n'), ''));
end $$;

with parsed as (
  select e.id, pg_temp.parse_sm(e.remarks) x from catering_events e
  where e.remarks ilike '%second menu%its amount is included%'
    and not exists (select 1 from catering_event_days d where d.catering_event_id = e.id)
)
update catering_events e set
  second_menus = p.x->'menus',
  remarks = nullif(btrim(regexp_replace(coalesce(p.x->>'rest',''), '\n\s*\n(\s*\n)+', E'\n\n', 'g'), E' \n'), '')
from parsed p where p.id = e.id and p.x is not null;

-- empty totals: one-day events from the event's menus, many-day events from their days' menus
with t as (
  select e.id, round((coalesce(e.service_pax,0) + case when e.second_service_type is not null then coalesce(e.second_service_pax,0) else 0 end) * coalesce(e.price_per_pax,0)
    + (select coalesce(sum(coalesce((m->>'pax')::numeric,0)*coalesce((m->>'pricePerMeal')::numeric,0)),0) from jsonb_array_elements(e.second_menus) m), 2) total
  from catering_events e
  where e.total_amount is null and not exists (select 1 from quotations q where q.catering_event_id=e.id)
    and not exists (select 1 from catering_event_days d where d.catering_event_id=e.id)
  union all
  select d.catering_event_id, round(sum((coalesce(d.service_pax,0) + case when d.second_service_type is not null then coalesce(d.second_service_pax,0) else 0 end) * coalesce(d.price_per_pax,0)
    + (select coalesce(sum(coalesce((m->>'pax')::numeric,0)*coalesce((m->>'pricePerMeal')::numeric,0)),0) from jsonb_array_elements(d.second_menus) m)), 2)
  from catering_event_days d join catering_events e on e.id=d.catering_event_id
  where e.total_amount is null and not exists (select 1 from quotations q where q.catering_event_id=e.id)
  group by d.catering_event_id
)
update catering_events e set total_amount = t.total from t where t.id=e.id and t.total > 0 and e.total_amount is null;
