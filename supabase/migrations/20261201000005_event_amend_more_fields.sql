-- Event amendments: more of what can be changed counts as an amendment (second menus, extra charges, PIC, phone, sales agent,
-- end time, meals, address, special requirements, set-up notes, customer needs)
create or replace function public.catering_events_amended() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  changes text;
  who text;
begin
  if auth.uid() is null then return null; end if;
  changes := concat_ws('; ',
    public.amend_line('Name', old.event_name, new.event_name),
    public.amend_line('Date', old.event_date, new.event_date),
    public.amend_line('End date', old.end_date, new.end_date),
    public.amend_line('Set-up time', left(old.setup_time::text, 5), left(new.setup_time::text, 5)),
    public.amend_line('Event time', left(old.event_time::text, 5), left(new.event_time::text, 5)),
    public.amend_line('End time', left(old.end_time::text, 5), left(new.end_time::text, 5)),
    public.amend_line('Venue', old.location, new.location),
    public.amend_line('Address', old.event_address, new.event_address),
    public.amend_line('Pax', old.pax_count, new.pax_count),
    public.amend_line('Amount (RM)', old.total_amount, new.total_amount),
    public.amend_line('Price per pax', old.price_per_pax, new.price_per_pax),
    public.amend_line('Status', old.status::text, new.status::text),
    public.amend_line('Type', old.event_type, new.event_type),
    public.amend_line('Service', old.service_type, new.service_type),
    public.amend_line('Second service', old.second_service_type, new.second_service_type),
    public.amend_line('Second service pax', old.second_service_pax, new.second_service_pax),
    public.amend_line('Sales agent', old.sales_agent, new.sales_agent),
    public.amend_line('PIC', old.pic_name, new.pic_name),
    public.amend_line('PIC phone', old.pic_phone, new.pic_phone),
    public.amend_line('AutoCount quotation', old.autocount_quotation_no, new.autocount_quotation_no),
    public.amend_line('AutoCount invoice', old.autocount_invoice_no, new.autocount_invoice_no),
    case when old.meal_types is distinct from new.meal_types then 'Meals changed' end,
    case when old.customer_id is distinct from new.customer_id then 'Customer changed' end,
    case when old.menu_description is distinct from new.menu_description then 'Menu changed' end,
    case when old.second_menus is distinct from new.second_menus then
      'Second menus changed (' || jsonb_array_length(coalesce(old.second_menus, '[]')) || ' → ' || jsonb_array_length(coalesce(new.second_menus, '[]')) || ')' end,
    case when coalesce(old.extra_items, '[]') is distinct from coalesce(new.extra_items, '[]') then 'Extra charges changed' end,
    case when old.special_requirements is distinct from new.special_requirements then 'Special requirements changed' end,
    case when old.kitchen_setup is distinct from new.kitchen_setup or old.catering_setup is distinct from new.catering_setup then 'Set-up notes changed' end,
    case when old.requirements is distinct from new.requirements or old.additional is distinct from new.additional then 'Customer needs changed' end,
    case when old.remarks is distinct from new.remarks then 'Remarks changed' end
  );
  if changes = '' then return null; end if;
  who := public.actor_name();
  perform public.notify_amendment(new.company_id, 'event_amended', new.id,
    'Event amended by ' || who || ': ' || new.event_name || coalesce(' (' || new.event_reference || ')', ''),
    changes, '/catering/' || new.id);
  return null;
end $$;

create or replace function public.catering_event_days_amended() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
  ev record;
  changes text;
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select id, company_id, event_name, event_reference into ev from public.catering_events where id = r.catering_event_id;
  if ev.id is null then return null; end if;
  if tg_op = 'UPDATE' then
    changes := concat_ws('; ',
      public.amend_line('Date', old.day_date, new.day_date),
      public.amend_line('Set-up time', left(old.setup_time::text, 5), left(new.setup_time::text, 5)),
      public.amend_line('Event time', left(old.event_time::text, 5), left(new.event_time::text, 5)),
      public.amend_line('Pax', old.service_pax, new.service_pax),
      public.amend_line('Second service pax', old.second_service_pax, new.second_service_pax),
      public.amend_line('Service', old.service_type, new.service_type),
      public.amend_line('Price per pax', old.price_per_pax, new.price_per_pax),
      case when old.menu_details is distinct from new.menu_details then 'Menu changed' end,
      case when old.second_menus is distinct from new.second_menus then
        'Second menus changed (' || jsonb_array_length(coalesce(old.second_menus, '[]')) || ' → ' || jsonb_array_length(coalesce(new.second_menus, '[]')) || ')' end,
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
