-- Limit on new orders, so nobody can fill the order list with fake orders.
-- place_order is open to anonymous shoppers; this trigger runs on every new order row.
-- At most 5 orders from one phone number in an hour, and at most 60 orders from everyone in 10 minutes.
-- The shop shows "too many orders" on checkout (error text "too_many_orders").
-- Rollback: db/order-rate-limit-rollback.sql

create or replace function public.orders_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _digits text := right(regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), 9);
begin
  if _digits <> '' and (
    select count(*) from public.orders
    where created_at > now() - interval '1 hour'
      and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9) = _digits
  ) >= 5 then
    raise exception 'too_many_orders';
  end if;
  if (select count(*) from public.orders where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'too_many_orders';
  end if;
  return new;
end;
$$;

revoke all on function public.orders_rate_limit() from public, anon, authenticated;

create index if not exists orders_created_at_idx on public.orders (created_at desc);

drop trigger if exists orders_rate_limit on public.orders;
create trigger orders_rate_limit
  before insert on public.orders
  for each row execute function public.orders_rate_limit();
