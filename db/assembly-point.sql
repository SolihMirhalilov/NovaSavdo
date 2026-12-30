-- Assembly point (vision doc, MVP 2: «точка сборки заказов»).
-- A shop brings its items to the Nuqta point within 24 hours; Nuqta checks them, packs one bag per order
-- and sends it with one courier. This file adds:
-- 1. assembly_points: where shops bring items (address, hours, phone). The admin fills it in; the shop
--    cabinet shows the active point. At the start that is the XWAY and EMERALDS warehouse.
-- 2. seller_orders.received_at: the point staff mark a shop's part as received (not the shop's own word).
-- 3. admin_assembly_board: open orders with their shop parts, what has arrived and what is late,
--    and whether the order is ready to pack. Platform-own shops (is_own) count as already at the point.
-- Needs db/sellers.sql. Nothing in place_order or the shop's status flow changes.
-- Safe to run twice. Rollback: db/assembly-point-rollback.sql.

create table if not exists public.assembly_points (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  address text not null check (char_length(address) between 5 and 300),
  landmark text check (landmark is null or char_length(landmark) <= 200),
  hours text check (hours is null or char_length(hours) <= 100),
  phone text check (phone is null or char_length(phone) <= 30),
  map_url text check (map_url is null or map_url ~ '^https://'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.assembly_points enable row level security;
revoke all on public.assembly_points from anon, authenticated;
grant select, insert, update, delete on public.assembly_points to authenticated;
grant all on public.assembly_points to service_role;
drop policy if exists "assembly points read" on public.assembly_points;
create policy "assembly points read" on public.assembly_points for select to authenticated
  using (is_active or public.has_role(auth.uid(), 'admin'));
drop policy if exists "assembly points admin write" on public.assembly_points;
create policy "assembly points admin write" on public.assembly_points for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
drop trigger if exists assembly_points_touch on public.assembly_points;
create trigger assembly_points_touch before update on public.assembly_points for each row execute function public.touch_updated_at();

alter table public.seller_orders add column if not exists received_at timestamptz;
alter table public.seller_orders add column if not exists received_by uuid;

-- Point staff (admin): a shop's part is at the point, or not after all. A received part reads as
-- «handed over» for the shop too.
create or replace function public.admin_set_part_received(_part uuid, _received boolean) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;
  select id, status into s from seller_orders where id = _part for update;
  if not found then raise exception 'part_not_found'; end if;
  if s.status = 'cancelled' then raise exception 'part_cancelled'; end if;
  if coalesce(_received, false) then
    update seller_orders set received_at = coalesce(received_at, now()), received_by = auth.uid(),
           status = case when status in ('new', 'confirmed') then 'handed_over' else status end,
           status_changed_at = case when status in ('new', 'confirmed') then now() else status_changed_at end,
           updated_at = now()
     where id = _part;
  else
    update seller_orders set received_at = null, received_by = null, updated_at = now() where id = _part;
  end if;
  return (select received_at from seller_orders where id = _part);
end $$;
revoke all on function public.admin_set_part_received(uuid, boolean) from public, anon;
grant execute on function public.admin_set_part_received(uuid, boolean) to authenticated;

-- Point board (admin): orders from the last _days days that are not delivered or cancelled.
-- late = a shop part not received 24 hours after the order. ready = every part is at the point.
create or replace function public.admin_assembly_board(_days integer default 30)
returns table(order_id uuid, order_number bigint, created_at timestamptz, status text, customer_name text,
              address text, parts jsonb, received integer, waiting integer, late integer, ready boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;
  return query
  with p as (
    select so.order_id, so.id, so.status, so.items_count, so.received_at, s.name, s.is_own,
           (s.is_own or so.received_at is not null) as here
      from seller_orders so join sellers s on s.id = so.seller_id
     where so.status <> 'cancelled')
  select o.id, o.number, o.created_at, o.status::text, o.customer_name, o.address,
         coalesce(jsonb_agg(jsonb_build_object('partId', p.id, 'shop', p.name, 'isOwn', p.is_own, 'status', p.status,
                  'items', p.items_count, 'receivedAt', p.received_at) order by p.is_own desc, p.name)
                  filter (where p.id is not null), '[]'::jsonb),
         count(*) filter (where p.here)::integer,
         count(*) filter (where p.id is not null and not p.here)::integer,
         count(*) filter (where p.id is not null and not p.here and o.created_at < now() - interval '24 hours')::integer,
         count(p.id) > 0 and bool_and(coalesce(p.here, false)) and not bool_or(coalesce(p.status = 'rejected', false))
    from orders o left join p on p.order_id = o.id
   where o.created_at > now() - make_interval(days => least(greatest(coalesce(_days, 30), 1), 120))
     and o.status not in ('delivered', 'cancelled')
   group by o.id
   order by o.created_at;
end $$;
revoke all on function public.admin_assembly_board(integer) from public, anon;
grant execute on function public.admin_assembly_board(integer) to authenticated;
