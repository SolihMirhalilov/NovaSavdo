-- Undo db/delivery-fee.sql. Orders keep their totals; the delivery fee column goes away.
drop trigger if exists orders_delivery_fee on public.orders;
drop function if exists public.orders_set_delivery_fee();
alter table public.orders drop constraint if exists orders_delivery_fee_check;
alter table public.orders drop column if exists delivery_fee;
