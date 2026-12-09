-- Operator credentials for the admin site. The password itself is never stored.
-- Existing allow-list rows stay; password_hash is null until an operator password is set.

alter table public.admin_users
  add column if not exists password_hash text,
  add column if not exists name text,
  add column if not exists disabled_at timestamptz;

comment on column public.admin_users.password_hash is
  'bcrypt hash of the operator password. The admin site compares a sign-in against this.';

comment on column public.admin_users.disabled_at is
  'Set when the operator is turned off. A sign-in is refused while this is set.';
