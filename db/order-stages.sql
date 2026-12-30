-- Where each item of the buyer's order is, for «Мои заказы» (vision doc, MVP 1: the buyer follows
-- the order by stages: confirmed, bought in China, in cargo, delivered).
-- order_items.delivery_stage (china / cargo / delivered) and china_departed_at already exist and
-- are set by the admin on the order. This only lets the buyer's device read them, the same way
-- my_order_statuses does: the order id is known only to that device and the phone must match.
-- Safe to run twice. Rollback: drop function public.my_order_item_stages(uuid[], text);

create or replace function public.my_order_item_stages(_ids uuid[], _phone text)
returns table(order_id uuid, product_id uuid, size text, color text, delivery_stage text, china_departed_at date)
language sql stable security definer set search_path = public as $$
  select i.order_id, i.product_id, i.size, i.color, i.delivery_stage, i.china_departed_at
  from order_items i join orders o on o.id = i.order_id
  where o.id = any(_ids[1:100]) and o.phone = btrim(coalesce(_phone, ''))
$$;
revoke all on function public.my_order_item_stages(uuid[], text) from public;
grant execute on function public.my_order_item_stages(uuid[], text) to anon, authenticated, service_role;
