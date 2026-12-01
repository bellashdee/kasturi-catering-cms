-- A sales agent can change or delete a payment proof they sent while it still waits for review. The form keeps a secret
-- "edit key" on the agent's phone; only its fingerprint (hash) is stored here. A deleted proof is kept (status 'deleted') for the record.
alter table public.payment_proof_submissions add column if not exists edit_token_hash text;
alter table public.payment_proof_submissions add column if not exists edited_at timestamptz;
alter table public.payment_proof_submissions add column if not exists deleted_at timestamptz;
alter table public.payment_proof_submissions add column if not exists deleted_by text;
alter table public.payment_proof_submissions drop constraint if exists payment_proof_submissions_status_check;
alter table public.payment_proof_submissions add constraint payment_proof_submissions_status_check check (status in ('pending', 'approved', 'rejected', 'deleted'));
