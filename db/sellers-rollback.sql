-- Nuqta: undo db/sellers.sql. Products, orders and stock stay; only the seller data and rules go.
begin;
drop policy if exists "seller media own folder" on storage.objects;
drop policy if exists "seller orders read" on public.orders;
drop policy if exists "seller own lines read" on public.order_items;
do $$ declare t text; begin
  foreach t in array array['product_images','product_variants','inventory','product_outfit_images'] loop
    execute format('drop policy if exists "seller own rows" on public.%I', t);
  end loop;
end $$;
drop policy if exists "seller own products" on public.products;
drop policy if exists "public read" on public.products;
create policy "public read" on public.products for select to anon, authenticated using (true);

drop trigger if exists orders_seller_parts on public.orders;
drop trigger if exists order_items_seller_after on public.order_items;
drop trigger if exists order_items_seller_before on public.order_items;
drop trigger if exists products_seller_guard on public.products;

drop function if exists public.seller_balances();
drop function if exists public.admin_move_products(uuid[], uuid);
drop function if exists public.admin_seller_members(uuid);
drop function if exists public.admin_add_seller_member(uuid, text);
drop function if exists public.seller_set_stock(uuid, integer);
drop function if exists public.seller_update_profile(uuid, text, text, text, text);
drop function if exists public.seller_set_part_status(uuid, text, text);
drop function if exists public.order_status_seller_parts();
drop function if exists public.order_item_seller_after();
drop function if exists public.order_item_seller_before();
drop function if exists public.refresh_seller_order(uuid, uuid);
drop function if exists public.product_seller_guard();

drop table if exists public.seller_payouts;
drop table if exists public.seller_orders;
alter table public.order_items drop column if exists seller_id;
alter table public.products drop column if exists seller_id;
drop table if exists public.seller_members;
drop table if exists public.sellers;
drop function if exists public.seller_visible(uuid);
drop function if exists public.is_product_seller(uuid);
drop function if exists public.is_seller_member(uuid);
commit;
