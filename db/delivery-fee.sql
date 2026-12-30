-- Delivery fee per order (rule decided 28 Dec 2026).
-- One delivery per order: 25 000 sum, paid by the buyer; free from 700 000 sum of goods.
--
-- orders.total stays the goods total (after discounts), as admin finance and analytics read it.
-- orders.delivery_fee is what the buyer pays on top. What the buyer pays = total + delivery_fee.
--
-- place_order is NOT changed: whichever version is live, it inserts the order and then sets its
-- total. A trigger fills delivery_fee the first time the order has a total, and never again, so
-- an admin who edits the total later does not change the delivery the buyer was shown.
--
-- Safe to run twice. Rollback: db/delivery-fee-rollback.sql.

alter table public.orders add column if not exists delivery_fee numeric;

-- Orders placed before this rule: delivery was agreed by phone, so no fee on the site.
update public.orders set delivery_fee = 0 where delivery_fee is null;

create or replace function public.orders_set_delivery_fee() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.delivery_fee is null and coalesce(new.total, 0) > 0 then
    new.delivery_fee := case when new.total >= 700000 then 0 else 25000 end;
  end if;
  return new;
end $$;

drop trigger if exists orders_delivery_fee on public.orders;
create trigger orders_delivery_fee before insert or update of total on public.orders
  for each row execute function public.orders_set_delivery_fee();

alter table public.orders drop constraint if exists orders_delivery_fee_check;
alter table public.orders add constraint orders_delivery_fee_check check (delivery_fee is null or delivery_fee >= 0);

-- The buyer's "my orders" on another device reads statuses through my_order_statuses;
-- the fee is read together with the order (own orders read policy), nothing else to grant.
