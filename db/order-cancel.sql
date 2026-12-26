-- Nuqta: order cancellation. Run once in the Supabase SQL Editor; safe to run again.
--  * A cancelled order gives its items back to stock; reopening it takes them again.
--  * The buyer can cancel their own order from the site while it is new, pending or confirmed.
--  * The site can read the current status of the buyer's own orders.
begin;

alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.orders add column if not exists cancelled_by text;
do $$ begin
  alter table public.orders add constraint orders_cancelled_by_check check (cancelled_by is null or cancelled_by in ('customer','admin'));
exception when duplicate_object then null; end $$;

-- Stock follows the cancelled status, whoever changes it (admin page or the buyer's RPC).
create or replace function public.order_status_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; _stock integer;
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status = 'cancelled' then
    new.cancelled_at := now();
    new.cancelled_by := coalesce(nullif(current_setting('app.cancelled_by', true), ''), 'admin');
    perform set_config('app.stock_reason', 'return', true);
    perform set_config('app.stock_note', 'Отмена заказа #' || new.number, true);
    for r in select product_id, sum(quantity)::integer as qty from order_items
             where order_id = new.id and product_id is not null group by product_id loop
      insert into inventory(product_id, quantity) values (r.product_id, 0) on conflict do nothing;
      update inventory set quantity = quantity + r.qty, updated_at = now() where product_id = r.product_id;
    end loop;
  elsif old.status = 'cancelled' then
    new.cancelled_at := null;
    new.cancelled_by := null;
    perform set_config('app.stock_reason', 'order', true);
    perform set_config('app.stock_note', 'Заказ #' || new.number || ' снова открыт', true);
    for r in select oi.product_id, sum(oi.quantity)::integer as qty, min(oi.name) as name from order_items oi
             where oi.order_id = new.id and oi.product_id is not null group by oi.product_id loop
      select quantity into _stock from inventory where product_id = r.product_id for update;
      if coalesce(_stock, 0) < r.qty then raise exception 'out_of_stock:%', r.name; end if;
      update inventory set quantity = quantity - r.qty, updated_at = now() where product_id = r.product_id;
    end loop;
  end if;
  return new;
end $$;
revoke all on function public.order_status_stock() from public, anon, authenticated;
drop trigger if exists order_status_stock on public.orders;
create trigger order_status_stock before update of status on public.orders
  for each row execute function public.order_status_stock();

-- Which statuses the buyer may still cancel from. Keep in step with CUSTOMER_CANCELLABLE in src/lib/orderStatus.ts.
create or replace function public.cancel_my_order(_order uuid, _phone text) returns text
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select id, status, phone, user_id into o from orders where id = _order for update;
  if not found or (o.phone <> btrim(coalesce(_phone, '')) and (auth.uid() is null or o.user_id is distinct from auth.uid())) then
    raise exception 'order_not_found';
  end if;
  if o.status = 'cancelled' then return 'cancelled'; end if;
  if o.status not in ('new', 'pending', 'confirmed') then raise exception 'order_not_cancellable:%', o.status; end if;
  perform set_config('app.cancelled_by', 'customer', true);
  update orders set status = 'cancelled' where id = _order;
  return 'cancelled';
end $$;
revoke all on function public.cancel_my_order(uuid, text) from public;
grant execute on function public.cancel_my_order(uuid, text) to anon, authenticated, service_role;

-- Current status of the orders kept on the buyer's device. The order id is only known to that
-- device, and the phone has to match too.
create or replace function public.my_order_statuses(_ids uuid[], _phone text)
returns table(id uuid, status public.order_status, cancelled_by text)
language sql stable security definer set search_path = public as $$
  select o.id, o.status, o.cancelled_by from orders o
  where o.id = any(_ids[1:100]) and o.phone = btrim(coalesce(_phone, ''))
$$;
revoke all on function public.my_order_statuses(uuid[], text) from public;
grant execute on function public.my_order_statuses(uuid[], text) to anon, authenticated, service_role;

commit;
