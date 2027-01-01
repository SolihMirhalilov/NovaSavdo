-- Undo db/seller-open-shop.sql. Draft shops become paused (still hidden), so nothing shows up by itself.
-- Shops, products and memberships stay. Approval from an application works as before.
begin;
update public.sellers set status = 'paused' where status = 'draft';
alter table public.sellers drop constraint if exists sellers_status_check;
alter table public.sellers add constraint sellers_status_check check (status in ('active','paused'));
drop policy if exists "signed in sellers read" on public.sellers;
drop policy if exists "public active sellers read" on public.sellers;
create policy "public active sellers read" on public.sellers for select to anon, authenticated using (status = 'active' or public.is_seller_member(id));
drop function if exists public.open_my_shop(text,text,text,text,text);
drop function if exists public.admin_set_seller_status(uuid, text);

create or replace function public.order_item_seller_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seller_id is null and new.product_id is not null then
    select seller_id into new.seller_id from products where id = new.product_id;
  end if;
  return new;
end $$;
revoke all on function public.order_item_seller_before() from public, anon, authenticated;

-- admin_approve_seller_application keeps working (it only also fills contact_name and published_at);
-- to go fully back, run its definition from db/seller-signup.sql again, then:
-- drop function if exists public.seller_pick_slug(text);
-- alter table public.sellers drop column if exists contact_name, drop column if exists published_at;
commit;
