-- When somebody else records, changes or deletes a customer payment, or approves / rejects / edits / deletes a payment proof,
-- Ms. Nabilah (the amendment watchers) is told on the bell and on her phone. Changes she makes herself, and changes with no
-- signed-in person (e.g. the sales agent's public form, which has its own notification), are not sent.
create or replace function public.customer_payments_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
  inv text;
  money text;
  body text;
  verb text;
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  money := 'RM ' || to_char(r.amount, 'FM999,999,990.00');
  select invoice_number into inv from public.customer_invoices where id = r.customer_invoice_id;
  if tg_op = 'INSERT' then
    verb := 'recorded a payment';
    body := concat_ws(' · ', inv, money, to_char(new.payment_date, 'DD/MM/YYYY'), nullif('Ref ' || coalesce(new.payment_reference, ''), 'Ref '));
  elsif tg_op = 'DELETE' then
    verb := 'deleted a payment';
    body := concat_ws(' · ', inv, money, to_char(old.payment_date, 'DD/MM/YYYY'), nullif('Ref ' || coalesce(old.payment_reference, ''), 'Ref '));
  else
    if old.amount is not distinct from new.amount and old.payment_date is not distinct from new.payment_date
       and old.payment_reference is not distinct from new.payment_reference and old.payment_remarks is not distinct from new.payment_remarks then
      return null;
    end if;
    verb := 'changed a payment';
    body := concat_ws('; ', inv,
      public.amend_line('Amount', old.amount, new.amount),
      public.amend_line('Date', old.payment_date, new.payment_date),
      public.amend_line('Ref', old.payment_reference, new.payment_reference),
      public.amend_line('Remarks', old.payment_remarks, new.payment_remarks));
  end if;
  perform public.notify_amendment(r.company_id, 'payment_amended', r.customer_invoice_id,
    public.actor_name() || ' ' || verb || coalesce(' (' || inv || ')', ''), body, '/finance/invoices/' || r.customer_invoice_id);
  return null;
end $$;

drop trigger if exists customer_payments_changed on public.customer_payments;
create trigger customer_payments_changed after insert or update or delete on public.customer_payments
  for each row execute function public.customer_payments_changed();

create or replace function public.payment_proofs_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  verb text;
  body text := concat_ws(' · ', new.invoice_number, 'RM ' || to_char(new.amount, 'FM999,999,990.00'), new.sales_agent);
begin
  if auth.uid() is null then return null; end if;
  if old.status is distinct from new.status then
    verb := case new.status when 'approved' then 'approved a payment proof' when 'rejected' then 'rejected a payment proof'
                            when 'deleted' then 'deleted a payment proof' else 'changed a payment proof' end;
    if new.review_note is not null and new.status in ('approved', 'rejected') then body := body || ' · ' || new.review_note; end if;
  elsif old.edited_at is distinct from new.edited_at then
    verb := 'changed a payment proof';
    body := concat_ws('; ', new.invoice_number,
      public.amend_line('Sales agent', old.sales_agent, new.sales_agent),
      public.amend_line('Invoice', old.invoice_number, new.invoice_number),
      public.amend_line('Amount', old.amount, new.amount),
      public.amend_line('Paid on', old.payment_date, new.payment_date),
      public.amend_line('Ref', old.reference, new.reference),
      public.amend_line('Remarks', old.remarks, new.remarks));
  else
    return null;
  end if;
  -- the proof and the payment it records share one notification (same invoice, same minute)
  perform public.notify_amendment(new.company_id, 'payment_amended', coalesce(new.customer_invoice_id, new.id),
    public.actor_name() || ' ' || verb || ' (' || new.invoice_number || ')', body, '/finance/payment-proofs');
  return null;
end $$;

drop trigger if exists payment_proofs_changed on public.payment_proof_submissions;
create trigger payment_proofs_changed after update on public.payment_proof_submissions
  for each row execute function public.payment_proofs_changed();
