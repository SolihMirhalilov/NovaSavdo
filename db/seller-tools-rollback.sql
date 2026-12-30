-- Undo db/seller-tools.sql (run db/sellers-rollback.sql afterwards only if you undo sellers too).
-- Stock per size, the stock history, Telegram links and the view counts are deleted.
begin;
drop trigger if exists order_items_stock_variant on public.order_items;
drop trigger if exists orders_stock_variants on public.orders;
drop function if exists public.order_item_stock_variant();
drop function if exists public.order_status_stock_variants();
drop function if exists public.seller_stock_move(uuid, text, text, integer, text, text);
drop function if exists public.seller_stock_count(uuid, jsonb);
drop function if exists public.seller_set_low_stock(uuid, integer);
drop function if exists public.stock_move_total(uuid, integer, text, text);
drop function if exists public.stock_check_option(uuid, text, text);
drop function if exists public.stock_variant(uuid, text, text);
drop function if exists public.seller_set_part_paid(uuid, boolean, text);
drop function if exists public.seller_telegram_code(uuid);
drop function if exists public.seller_telegram_unlink(uuid);
drop function if exists public.bot_link_seller_chat(text, bigint);
drop function if exists public.bot_take_seller_notifications(integer);
drop function if exists public.bot_move_seller_chat(bigint, bigint);
drop function if exists public.bot_seller_part_action(uuid, bigint, text, text);
drop function if exists public.bot_take_daily_reports(integer);
drop function if exists public.seller_import_products(uuid, jsonb, boolean, uuid);
drop function if exists public.track_product_events(uuid[], uuid[]);
drop function if exists public.seller_trial_report(uuid);
drop table if exists public.seller_stock_moves;
drop table if exists public.seller_telegram_codes;
drop table if exists public.seller_telegram;
drop table if exists public.product_daily_stats;
drop index if exists public.product_variants_product_size_color_idx;
alter table public.seller_orders drop column if exists paid_at, drop column if exists paid_method,
  drop column if exists paid_by, drop column if exists notified_at;
alter table public.sellers drop column if exists low_stock_threshold;
-- seller_balances() goes back to the version in db/sellers.sql.
drop function if exists public.seller_balances();
create function public.seller_balances() returns table(
  seller_id uuid, seller_name text, is_own boolean,
  earned_total numeric, earned_commission numeric, earned_payout numeric,
  pending_total numeric, pending_payout numeric, paid numeric, due numeric)
language plpgsql stable security definer set search_path = public as $$
declare _admin boolean := public.has_role(auth.uid(),'admin');
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  return query
  with p as (
    select so.seller_id,
      sum(so.total) filter (where o.status = 'delivered') as et,
      sum(so.commission) filter (where o.status = 'delivered') as ec,
      sum(so.payout) filter (where o.status = 'delivered') as ep,
      sum(so.total) filter (where o.status not in ('delivered','cancelled')) as pt,
      sum(so.payout) filter (where o.status not in ('delivered','cancelled')) as pp
    from seller_orders so join orders o on o.id = so.order_id
    where so.status not in ('rejected','cancelled')
    group by so.seller_id),
  pay as (select sp.seller_id, sum(sp.amount) as paid from seller_payouts sp group by sp.seller_id)
  select s.id, s.name, s.is_own,
         coalesce(p.et,0), coalesce(p.ec,0), coalesce(p.ep,0), coalesce(p.pt,0), coalesce(p.pp,0),
         coalesce(pay.paid,0), coalesce(p.ep,0) - coalesce(pay.paid,0)
    from sellers s left join p on p.seller_id = s.id left join pay on pay.seller_id = s.id
   where _admin or public.is_seller_member(s.id)
   order by s.name;
end $$;
revoke all on function public.seller_balances() from public, anon;
grant execute on function public.seller_balances() to authenticated;
-- Seller: set stock of an own product (logged like an admin adjustment).
create or replace function public.seller_set_stock(_product uuid, _quantity integer) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_product_seller(_product) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  if _quantity is null or _quantity < 0 or _quantity > 100000 then raise exception 'invalid_quantity'; end if;
  perform set_config('app.stock_reason', 'adjustment', true);
  perform set_config('app.stock_note', 'Продавец', true);
  insert into inventory(product_id, quantity) values (_product, _quantity)
    on conflict (product_id) do update set quantity = excluded.quantity, updated_at = now();
  return _quantity;
end $$;
revoke all on function public.seller_set_stock(uuid, integer) from public, anon;
grant execute on function public.seller_set_stock(uuid, integer) to authenticated;
-- Sellers edit their own sizes/colours directly again, as db/sellers.sql allows.
drop policy if exists "seller own rows" on public.product_variants;
create policy "seller own rows" on public.product_variants for all to authenticated
  using (public.is_product_seller(product_id)) with check (public.is_product_seller(product_id));
commit;
