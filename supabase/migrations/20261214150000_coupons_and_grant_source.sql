-- Coupons and a source on grant_premium.
--
-- Premium is still only users.plan and users.premium_until, written by
-- grant_premium. A coupon changes the amount due. It does not change
-- plans.amount, which is what an ordinary bKash payment must match.
--
-- The 3-argument grant_premium stays, and delegates, so the phone and
-- claim_premium keep calling it. A fourth argument records who granted it.
-- Apply on Dose-Care-Dev only.

create or replace function public.grant_premium(
  p_user_id uuid,
  p_plan text,
  p_payment_reference text default null,
  p_source text default 'bkash_manual'
)
returns users
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user public.users;
  v_days integer;
  v_trial_ends timestamptz;
  v_starts_at timestamptz;
  v_source text;
begin
  if p_plan not in ('monthly', 'yearly') then
    raise exception 'Unknown plan %', p_plan using errcode = 'check_violation';
  end if;

  v_source := coalesce(nullif(btrim(p_source), ''), 'bkash_manual');
  if v_source not in ('bkash_manual', 'admin_grant', 'coupon') then
    raise exception 'Unknown premium source %', v_source using errcode = 'check_violation';
  end if;

  v_days := case p_plan when 'monthly' then 30 else 365 end;

  select * into v_user
  from public.users
  where id = p_user_id
  for update;

  if v_user.id is null then
    raise exception 'No user %', p_user_id using errcode = 'no_data_found';
  end if;

  select e.trial_ends_at into v_trial_ends
  from public.user_entitlements e
  where e.user_id = p_user_id;

  v_starts_at := greatest(
    now(),
    coalesce(v_trial_ends, now()),
    coalesce(v_user.premium_until, now())
  );

  update public.users
  set plan = 'premium',
      premium_until = public.dhaka_day_start_after(v_starts_at, v_days),
      plan_period = p_plan,
      plan_source = v_source,
      premium_since = coalesce(premium_since, now())
  where id = p_user_id
  returning * into v_user;

  update public.user_entitlements
  set last_payment_reference = coalesce(p_payment_reference, last_payment_reference)
  where user_id = p_user_id;

  return v_user;
end;
$function$;

-- The original 3-argument function is what claim_premium and the phone call.
-- Keep that signature and send it through the 4-argument writer as a bKash grant.
create or replace function public.grant_premium(
  p_user_id uuid,
  p_plan text,
  p_payment_reference text default null
)
returns users
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  return public.grant_premium(p_user_id, p_plan, p_payment_reference, 'bkash_manual');
end;
$function$;

revoke all on function public.grant_premium(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.grant_premium(uuid, text, text) from public, anon, authenticated;

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text,
  discount_kind text not null,
  discount_value numeric not null,
  plan_period text,
  audience text not null,
  max_redemptions integer,
  per_user_limit integer not null default 1,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint coupons_kind check (discount_kind in ('percent', 'fixed')),
  constraint coupons_value check (
    (discount_kind = 'percent' and discount_value >= 1 and discount_value <= 100)
    or (discount_kind = 'fixed' and discount_value > 0)
  ),
  constraint coupons_audience check (audience in ('everyone', 'selected')),
  constraint coupons_period check (plan_period is null or plan_period in ('monthly', 'yearly')),
  constraint coupons_limits check (
    per_user_limit >= 1
    and (max_redemptions is null or max_redemptions >= 1)
  ),
  constraint coupons_code_shape check (
    code is null or code ~ '^[a-z0-9][a-z0-9_-]{2,31}$'
  )
);

create unique index if not exists coupons_code_lower
  on public.coupons (code)
  where code is not null;

create index if not exists coupons_active_auto
  on public.coupons (created_at desc)
  where is_active and code is null and audience = 'everyone';

create table if not exists public.coupon_users (
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  primary key (coupon_id, user_id)
);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id),
  user_id uuid not null references public.users (id),
  plan_period text not null,
  list_amount numeric not null,
  discount_amount numeric not null,
  amount_due numeric not null,
  trx_id text,
  status text not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  constraint coupon_redemptions_status check (status in ('reserved', 'redeemed')),
  constraint coupon_redemptions_period check (plan_period in ('monthly', 'yearly')),
  constraint coupon_redemptions_money check (
    list_amount >= 0 and discount_amount >= 0 and amount_due >= 0
    and amount_due = list_amount - discount_amount
  )
);

create unique index if not exists coupon_redemptions_trx
  on public.coupon_redemptions (trx_id)
  where trx_id is not null;

create index if not exists coupon_redemptions_user
  on public.coupon_redemptions (coupon_id, user_id);

alter table public.coupons enable row level security;
alter table public.coupon_users enable row level security;
alter table public.coupon_redemptions enable row level security;

revoke all on public.coupons from public, anon, authenticated;
revoke all on public.coupon_users from public, anon, authenticated;
revoke all on public.coupon_redemptions from public, anon, authenticated;

-- One offer. A typed code wins. Otherwise the newest automatic everyone-offer.
-- Returns no row when nothing applies. Does not stack.
create or replace function public._coupon_pick(
  p_user_id uuid,
  p_period text,
  p_code text
)
returns public.coupons
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_code text := nullif(lower(btrim(coalesce(p_code, ''))), '');
  v_coupon public.coupons;
begin
  if p_period not in ('monthly', 'yearly') then
    return null;
  end if;

  if v_code is not null then
    select c.* into v_coupon
    from public.coupons c
    where c.is_active
      and c.code = v_code
      and c.starts_at <= now()
      and (c.ends_at is null or c.ends_at > now())
      and (c.plan_period is null or c.plan_period = p_period)
      and (
        c.audience = 'everyone'
        or exists (
          select 1 from public.coupon_users u
          where u.coupon_id = c.id and u.user_id = p_user_id
        )
      )
    order by c.created_at desc
    limit 1;
    return v_coupon;
  end if;

  select c.* into v_coupon
  from public.coupons c
  where c.is_active
    and c.code is null
    and c.audience = 'everyone'
    and c.starts_at <= now()
    and (c.ends_at is null or c.ends_at > now())
    and (c.plan_period is null or c.plan_period = p_period)
  order by c.created_at desc
  limit 1;
  return v_coupon;
end;
$function$;

revoke all on function public._coupon_pick(uuid, text, text) from public, anon, authenticated;

create or replace function public._coupon_amounts(
  p_coupon public.coupons,
  p_list numeric
)
returns table (discount_amount numeric, amount_due numeric)
language sql
immutable
as $function$
  select
    case
      when p_coupon.discount_kind = 'percent'
        then round(p_list * p_coupon.discount_value / 100)
      else least(p_coupon.discount_value, p_list)
    end,
    p_list - case
      when p_coupon.discount_kind = 'percent'
        then round(p_list * p_coupon.discount_value / 100)
      else least(p_coupon.discount_value, p_list)
    end;
$function$;

revoke all on function public._coupon_amounts(public.coupons, numeric) from public, anon, authenticated;

create or replace function public._coupon_within_limits(
  p_coupon public.coupons,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    (
      p_coupon.max_redemptions is null
      or (
        select count(*) from public.coupon_redemptions r
        where r.coupon_id = p_coupon.id and r.status = 'redeemed'
      ) < p_coupon.max_redemptions
    )
    and (
      select count(*) from public.coupon_redemptions r
      where r.coupon_id = p_coupon.id
        and r.user_id = p_user_id
        and r.status = 'redeemed'
    ) < p_coupon.per_user_limit;
$function$;

revoke all on function public._coupon_within_limits(public.coupons, uuid) from public, anon, authenticated;

create or replace function public.quote_premium_offer(
  p_period text,
  p_code text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_user public.users;
  v_list numeric;
  v_coupon public.coupons;
  v_discount numeric;
  v_due numeric;
begin
  if p_period not in ('monthly', 'yearly') then
    return jsonb_build_object('code', 'INVALID_INPUT');
  end if;

  select * into v_user
  from public.users
  where google_id = auth.uid()::text;

  if v_user.id is null then
    return jsonb_build_object('code', 'USER_NOT_FOUND');
  end if;
  if v_user.is_anonymous then
    return jsonb_build_object('code', 'ANONYMOUS_USER');
  end if;

  select amount into v_list
  from public.plans
  where period = p_period and is_active
  limit 1;

  if v_list is null then
    return jsonb_build_object('code', 'NOT_A_PLAN_PRICE');
  end if;

  v_coupon := public._coupon_pick(v_user.id, p_period, p_code);
  if v_coupon is null then
    if nullif(btrim(coalesce(p_code, '')), '') is not null then
      return jsonb_build_object('code', 'COUPON_INVALID', 'list_amount', v_list, 'amount_due', v_list);
    end if;
    return jsonb_build_object(
      'code', 'NONE',
      'list_amount', v_list,
      'discount_amount', 0,
      'amount_due', v_list
    );
  end if;

  if not public._coupon_within_limits(v_coupon, v_user.id) then
    return jsonb_build_object('code', 'COUPON_LIMIT', 'list_amount', v_list, 'amount_due', v_list);
  end if;

  select a.discount_amount, a.amount_due
    into v_discount, v_due
  from public._coupon_amounts(v_coupon, v_list) a;

  return jsonb_build_object(
    'code', 'OK',
    'coupon_id', v_coupon.id,
    'list_amount', v_list,
    'discount_amount', v_discount,
    'amount_due', v_due
  );
end;
$function$;

revoke all on function public.quote_premium_offer(text, text) from public, anon;
grant execute on function public.quote_premium_offer(text, text) to authenticated;

create or replace function public.redeem_premium_coupon(
  p_period text,
  p_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_quote jsonb;
  v_user public.users;
  v_due numeric;
  v_granted public.users;
begin
  v_quote := public.quote_premium_offer(p_period, p_code);
  if v_quote->>'code' is distinct from 'OK' then
    return v_quote;
  end if;

  v_due := (v_quote->>'amount_due')::numeric;
  if v_due <> 0 then
    return jsonb_build_object('code', 'NOT_FREE');
  end if;

  select * into v_user
  from public.users
  where google_id = auth.uid()::text
  for update;

  if not public._coupon_within_limits(
    (select c from public.coupons c where c.id = (v_quote->>'coupon_id')::uuid),
    v_user.id
  ) then
    return jsonb_build_object('code', 'COUPON_LIMIT');
  end if;

  insert into public.coupon_redemptions (
    coupon_id, user_id, plan_period, list_amount, discount_amount, amount_due, status, redeemed_at
  ) values (
    (v_quote->>'coupon_id')::uuid,
    v_user.id,
    p_period,
    (v_quote->>'list_amount')::numeric,
    (v_quote->>'discount_amount')::numeric,
    0,
    'redeemed',
    now()
  );

  v_granted := public.grant_premium(
    v_user.id,
    p_period,
    'coupon:' || (v_quote->>'coupon_id'),
    'coupon'
  );

  return jsonb_build_object(
    'code', 'SUCCESS',
    'plan_period', v_granted.plan_period,
    'premium_until', v_granted.premium_until
  );
end;
$function$;

revoke all on function public.redeem_premium_coupon(text, text) from public, anon;
grant execute on function public.redeem_premium_coupon(text, text) to authenticated;

-- Paid claim that may use a coupon. No code and no automatic offer delegates
-- to claim_premium, so an ordinary payment is unchanged. A discounted amount
-- is checked against the quoted figure, not the plan price.
create or replace function public.claim_with_offer(
  p_email text,
  p_trx_id text,
  p_amount numeric,
  p_period text,
  p_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_trx text := upper(regexp_replace(coalesce(p_trx_id, ''), '\s', '', 'g'));
  v_user public.users;
  v_list numeric;
  v_coupon public.coupons;
  v_discount numeric;
  v_due numeric;
  v_tx public.transactions%rowtype;
  v_granted public.users;
begin
  if p_period not in ('monthly', 'yearly') or v_trx = '' or p_amount is null or p_amount < 0 then
    return jsonb_build_object('code', 'INVALID_INPUT');
  end if;

  select * into v_user
  from public.users
  where lower(email) = v_email
  limit 1;

  if v_user.id is null then
    return jsonb_build_object('code', 'USER_NOT_FOUND');
  end if;
  if coalesce(v_user.is_anonymous, false) then
    return jsonb_build_object('code', 'ANONYMOUS_USER');
  end if;

  v_coupon := public._coupon_pick(v_user.id, p_period, p_code);
  if v_coupon is null then
    if nullif(btrim(coalesce(p_code, '')), '') is not null then
      return jsonb_build_object('code', 'COUPON_INVALID');
    end if;
    return public.claim_premium(v_email, v_trx, p_amount);
  end if;

  if not public._coupon_within_limits(v_coupon, v_user.id) then
    return jsonb_build_object('code', 'COUPON_LIMIT');
  end if;

  select amount into v_list
  from public.plans
  where period = p_period and is_active
  limit 1;
  if v_list is null then
    return jsonb_build_object('code', 'NOT_A_PLAN_PRICE');
  end if;

  select a.discount_amount, a.amount_due
    into v_discount, v_due
  from public._coupon_amounts(v_coupon, v_list) a;

  if v_due = 0 then
    return jsonb_build_object('code', 'NOT_FREE');
  end if;
  if p_amount <> v_due then
    return jsonb_build_object('code', 'AMOUNT_MISMATCH');
  end if;

  select * into v_tx
  from public.transactions
  where trx_id = v_trx
  for update;

  if not found then
    insert into public.pending_claims (user_id, trx_id, amount, status)
    select v_user.id, v_trx, v_due, 'pending'
    where not exists (
      select 1 from public.pending_claims c
      where c.trx_id = v_trx and c.user_id = v_user.id and c.resolved_at is null
    );
    insert into public.coupon_redemptions (
      coupon_id, user_id, plan_period, list_amount, discount_amount, amount_due, trx_id, status
    )
    select v_coupon.id, v_user.id, p_period, v_list, v_discount, v_due, v_trx, 'reserved'
    where not exists (
      select 1 from public.coupon_redemptions r where r.trx_id = v_trx
    );
    return jsonb_build_object('code', 'WAITING');
  end if;

  if v_tx.claimed_at is not null then
    return jsonb_build_object('code', 'ALREADY_USED');
  end if;
  if v_tx.amount is null then
    return jsonb_build_object('code', 'AMOUNT_MISSING');
  end if;
  if v_tx.amount <> v_due then
    return jsonb_build_object('code', 'AMOUNT_MISMATCH');
  end if;
  if v_tx.received_at < now() - interval '7 days' then
    return jsonb_build_object('code', 'TOO_OLD');
  end if;

  insert into public.coupon_redemptions (
    coupon_id, user_id, plan_period, list_amount, discount_amount, amount_due, trx_id, status, redeemed_at
  ) values (
    v_coupon.id, v_user.id, p_period, v_list, v_discount, v_due, v_trx, 'redeemed', now()
  );

  update public.transactions
  set claimed_by = v_user.id,
      claimed_at = now()
  where trx_id = v_trx;

  v_granted := public.grant_premium(
    v_user.id,
    p_period,
    'coupon:' || v_coupon.id::text,
    'coupon'
  );

  return jsonb_build_object(
    'code', 'SUCCESS',
    'plan_period', v_granted.plan_period,
    'premium_until', v_granted.premium_until
  );
end;
$function$;

revoke all on function public.claim_with_offer(text, text, numeric, text, text) from public;
grant execute on function public.claim_with_offer(text, text, numeric, text, text) to anon, authenticated;

-- A reserved coupon settles when the bKash message arrives later.
create or replace function public.settle_reserved_coupon()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_row public.coupon_redemptions%rowtype;
begin
  select * into v_row
  from public.coupon_redemptions
  where trx_id = new.trx_id and status = 'reserved'
  for update;

  if not found or new.amount is distinct from v_row.amount_due then
    return new;
  end if;

  perform public.grant_premium(
    v_row.user_id,
    v_row.plan_period,
    'coupon:' || v_row.coupon_id::text,
    'coupon'
  );

  update public.coupon_redemptions
  set status = 'redeemed', redeemed_at = now()
  where id = v_row.id;

  update public.transactions
  set claimed_by = v_row.user_id,
      claimed_at = now()
  where trx_id = new.trx_id;

  update public.pending_claims
  set resolved_at = now(),
      status = 'approved'
  where trx_id = new.trx_id
    and user_id = v_row.user_id
    and resolved_at is null;

  return new;
end;
$function$;

drop trigger if exists coupons_settle_reserved on public.transactions;
create trigger coupons_settle_reserved
  after insert on public.transactions
  for each row
  execute function public.settle_reserved_coupon();

notify pgrst, 'reload schema';
