-- NovaSavdo: security hardening. Safe to run more than once.
-- has_role() is security definer: guests (anon) should not be able to probe who is an admin.
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
-- Trigger-only functions: nobody needs to call them directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_inventory_change() from public, anon, authenticated;
-- Security Advisor follow-ups (applied 2026-12-14)
alter function public.outfit_category_matches(text, text) set search_path = public;
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;
