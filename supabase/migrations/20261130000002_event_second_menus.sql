-- Second menus of an event / event day kept as real menus (menu, pax, price, meal and service type), not as remarks text,
-- so their amount counts in the event's total (revenue). Copies of the remarks before they were moved are kept in the backup tables.
alter table public.catering_events add column if not exists second_menus jsonb not null default '[]'::jsonb;
alter table public.catering_event_days add column if not exists second_menus jsonb not null default '[]'::jsonb;
create table if not exists public.backup_20261130_events_second_menu_remarks as
  select id, remarks, total_amount from public.catering_events where remarks ilike '%second menu%';
alter table public.backup_20261130_events_second_menu_remarks enable row level security;
create table if not exists public.backup_20261130_event_days_second_menu_remarks as
  select id, catering_event_id, remarks from public.catering_event_days where remarks ilike '%second menu%';
alter table public.backup_20261130_event_days_second_menu_remarks enable row level security;
