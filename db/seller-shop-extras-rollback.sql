-- Undo db/seller-shop-extras.sql (the new columns stay; they are unused without it).
begin;
drop function if exists public.bot_take_shop_status(int);
drop function if exists public.bot_take_new_shops(int);
drop function if exists public.shop_readiness(uuid[]);
drop function if exists public.admin_set_seller_status(uuid, text, text);
create or replace function public.admin_set_seller_status(_seller uuid, _status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  if _status not in ('draft','active','paused') then raise exception 'invalid_status'; end if;
  update sellers set status = _status,
         published_at = case when _status = 'active' then coalesce(published_at, now()) else published_at end,
         updated_at = now()
   where id = _seller;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_set_seller_status(uuid, text) from public, anon;
grant execute on function public.admin_set_seller_status(uuid, text) to authenticated;
commit;
