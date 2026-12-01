-- Revenue = the food menus + the additional requirements (priced additional services: delivery & equipment handling lump sum,
-- equipment handling, transportation x trips, staff serving x staff, dome sets x sets; and the extra charges).
-- Applied 2026-12-01 together with a data update: every event with priced menus follows "menus + additional requirements";
-- where the AutoCount invoice / quotation held charges that were not on the event, the difference was added to the event as
-- "Additional requirements (per AutoCount invoice ... / quotation)". Copies: backup_20261201_amount_additional, backup_20261201_revenue_formula.
-- (functions additional_services_amount, menus_amount, catering_events_amount_from_menus: see the database; this file is the record)
select 1;
