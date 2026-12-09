-- A claim must grant Premium through grant_premium.
--
-- claim_premium matches a bKash message, then asks _activate_premium to turn
-- the plan on. That inner function still writes users.plan itself, so a claim
-- during a trial burns trial days and ignores the Dhaka day boundary.
-- grant_premium is the writer the phone already trusts.
--
-- The body of _activate_premium is not in this repository. This migration
-- reads the live signature and replaces only that function, leaving the
-- matching logic in claim_premium alone. Apply it in the dev SQL editor.

do $rewire$
declare
  v_oid oid;
  v_args text;
  v_result text;
  v_nargs int;
  v_types oidvector;
  v_user_pos int;
  v_plan_pos int;
  v_index int;
  v_pos int;
  v_body text;
  v_sql text;
  v_claim text;
begin
  select p.oid
    into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = '_activate_premium'
  order by p.oid
  limit 1;

  if v_oid is null then
    raise notice 'claim grant: _activate_premium is not installed';
  elsif pg_get_functiondef(v_oid) ilike '%grant_premium%' then
    raise notice 'claim grant: _activate_premium already calls grant_premium';
  else
    v_args := pg_get_function_identity_arguments(v_oid);
    v_result := pg_get_function_result(v_oid);

    select p.pronargs, p.proargtypes
      into v_nargs, v_types
    from pg_proc p
    where p.oid = v_oid;

    -- oidvector subscripts start at 0. Casting to oid[] makes them 1-based.
    v_pos := 0;
    for v_index in 1 .. v_nargs loop
      v_pos := v_pos + 1;
      if v_user_pos is null and format_type((v_types::oid[])[v_index], null) = 'uuid' then
        v_user_pos := v_pos;
      elsif v_plan_pos is null and format_type((v_types::oid[])[v_index], null) = 'text' then
        v_plan_pos := v_pos;
      end if;
    end loop;

    if v_user_pos is null or v_plan_pos is null then
      raise exception
        'claim grant: _activate_premium(%) has no uuid user and text plan to pass to grant_premium',
        v_args;
    end if;

    if v_result = 'void' then
      v_body := format(
        'begin perform public.grant_premium($%s, $%s, %L); end',
        v_user_pos, v_plan_pos, 'claim'
      );
    elsif v_result in ('users', 'public.users') then
      v_body := format(
        'begin return public.grant_premium($%s, $%s, %L); end',
        v_user_pos, v_plan_pos, 'claim'
      );
    elsif v_result in ('json', 'jsonb') then
      v_body := format(
        'declare v_user public.users; begin v_user := public.grant_premium($%s, $%s, %L); return jsonb_build_object(''code'', ''SUCCESS'', ''plan_period'', v_user.plan_period, ''premium_until'', v_user.premium_until, ''user_id'', v_user.id)%s; end',
        v_user_pos,
        v_plan_pos,
        'claim',
        case when v_result = 'json' then '::json' else '' end
      );
    else
      raise exception
        'claim grant: _activate_premium returns %, so this migration will not rewrite it blindly',
        v_result;
    end if;

    v_sql := format(
      'create or replace function public._activate_premium(%s) returns %s language plpgsql security definer set search_path to public as $fn$ %s $fn$',
      v_args,
      v_result,
      v_body
    );
    execute v_sql;
  end if;

  -- A claim that writes the plan columns itself, and does not call either
  -- grant function, is still the bypass. Stop rather than guess at its body.
  select pg_get_functiondef(p.oid)
    into v_claim
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'claim_premium'
  limit 1;

  if v_claim is not null
     and v_claim ilike '%update%users%'
     and v_claim not ilike '%grant_premium%'
     and v_claim not ilike '%_activate_premium%'
  then
    raise exception
      'claim_premium writes users.plan itself. Route that write through grant_premium before shipping this migration.';
  end if;
end
$rewire$;

notify pgrst, 'reload schema';
