-- Undo db/release-bundle.sql, newest first. All or nothing. Leaves db/sellers.sql in place.
begin;

-- ===== db/activity-log-rollback.sql =====
do $$
declare _t text;
begin
  foreach _t in array array['products','inventory','product_variants','sellers','seller_members','seller_orders','seller_payouts','seller_discounts','seller_promo_codes'] loop
    if to_regclass('public.' || _t) is not null then
      execute format('drop trigger if exists log_activity on public.%I', _t);
    end if;
  end loop;
end;
$$;
drop function if exists public.log_activity();
drop table if exists public.activity_log;

-- ===== db/order-rate-limit-rollback.sql =====
drop trigger if exists orders_rate_limit on public.orders;
drop function if exists public.orders_rate_limit();
-- the index orders_created_at_idx is harmless and stays

-- ===== db/assembly-point-rollback.sql =====
-- Undo db/assembly-point.sql. Shop parts keep their statuses.
drop function if exists public.admin_assembly_board(integer);
drop function if exists public.admin_set_part_received(uuid, boolean);
alter table public.seller_orders drop column if exists received_by;
alter table public.seller_orders drop column if exists received_at;
drop table if exists public.assembly_points;

-- ===== db/seller-promo-rollback.sql =====
-- Undo db/seller-promo.sql. Orders keep their prices; the site goes back to place_order by itself.
drop function if exists public.place_order_v2(text, text, text, text, jsonb, text);
drop function if exists public.check_promo_code(text);
drop function if exists public.promo_code_live(text);
drop function if exists public.seller_set_promo_code_active(uuid, boolean);
drop function if exists public.seller_add_promo_code(uuid, text, integer, date, integer);
drop function if exists public.seller_set_look_discount(uuid, integer, integer);
drop function if exists public.can_manage_seller(uuid);
alter table public.order_items drop column if exists promo_code_id;
alter table public.order_items drop column if exists seller_discount_percent;
drop table if exists public.seller_promo_codes;
drop table if exists public.seller_discounts;

-- ===== db/shop-links-rollback.sql =====
-- Undo db/shop-links.sql. The visit counts are lost; shops are not touched.
drop function if exists public.seller_link_visits(date, date);
drop function if exists public.log_seller_visit(text, text);
drop table if exists public.seller_link_daily;

-- ===== db/weekly-looks-rollback.sql =====
-- Undo db/weekly-looks.sql. The looks are lost; products are not touched.
drop table if exists public.weekly_looks;

-- ===== db/buyer-telegram-rollback.sql =====
-- Undo db/buyer-telegram.sql. Linked chats are forgotten; orders are not touched.
drop function if exists public.bot_take_buyer_steps(integer);
drop function if exists public.bot_link_order_chat(text, bigint);
drop function if exists public.order_telegram_code(uuid, text);
drop function if exists public.order_buyer_step(uuid);
drop table if exists public.order_telegram_codes;
drop table if exists public.order_telegram;

-- ===== db/order-stages-rollback.sql =====
drop function if exists public.my_order_item_stages(uuid[], text);

-- ===== db/delivery-fee-rollback.sql =====
-- Undo db/delivery-fee.sql. Orders keep their totals; the delivery fee column goes away.
drop trigger if exists orders_delivery_fee on public.orders;
drop function if exists public.orders_set_delivery_fee();
alter table public.orders drop constraint if exists orders_delivery_fee_check;
alter table public.orders drop column if exists delivery_fee;

-- ===== db/seller-tools-rollback.sql =====
-- Undo db/seller-tools.sql (run db/sellers-rollback.sql afterwards only if you undo sellers too).
-- Stock per size, the stock history, Telegram links and the view counts are deleted.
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
