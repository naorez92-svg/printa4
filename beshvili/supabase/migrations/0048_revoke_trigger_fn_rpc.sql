-- Trigger-only SECURITY DEFINER functions should not be callable through the
-- REST /rpc endpoint by anon or signed-in users (Supabase linter 0028/0029).
-- Triggers keep working: they run with the function owner's rights, not the caller's.
do $$
declare f text;
begin
  foreach f in array array[
    'enforce_anon_event_rate','enforce_booklet_quota','enforce_booklet_result_caps',
    'handle_new_user','handle_plan_upgrade','increment_booklet_lifetime_count',
    'prevent_compass_paid_self_update','prevent_plan_self_update','rls_auto_enable']
  loop
    if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
               where n.nspname='public' and p.proname=f and p.pronargs=0) then
      execute format('revoke execute on function public.%I() from anon, authenticated, public', f);
    end if;
  end loop;
end $$;
