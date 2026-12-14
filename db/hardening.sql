-- NovaSavdo: security hardening. Safe to run more than once.
-- has_role() is security definer: guests (anon) should not be able to probe who is an admin.
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
-- Trigger-only functions: nobody needs to call them directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_inventory_change() from public, anon, authenticated;
