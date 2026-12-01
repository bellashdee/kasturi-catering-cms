-- who last changed a payment proof ("<agent> (sales agent)" from the form, or the office person's name), so a change by the
-- sales agent can be pushed to the office; changes also go to the push hook (the hook itself decides who, if anyone, is told)
alter table public.payment_proof_submissions add column if not exists edited_by text;
drop trigger if exists push_payment_proofs_update on public.payment_proof_submissions;
create trigger push_payment_proofs_update after update on public.payment_proof_submissions for each row
  when (old.edited_at is distinct from new.edited_at or old.status is distinct from new.status)
  execute function public.push_notify();
