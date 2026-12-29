-- Nuqta: sellers (marketplace MVP). Run once in the Supabase SQL Editor; safe to run again.
--  * New tables: sellers, seller_members (which account runs which shop), seller_orders (one shop's part of an order).
--  * Every product belongs to a seller. Products added without one (the Telegram bot, ZIP import) go to the default seller.
--  * Every order line remembers its seller; the shop's part of the order is kept up to date by triggers,
--    so place_order and quote_outfit stay exactly as they are.
--  * A seller account reads and writes only its own products, photos, Outfit PNGs, stock and order parts.
--  * Products of a paused seller disappear from the shop.
--  * Commission is fixed on each order part when it is created (0 for own shops and while the shop is free);
--    payouts the admin records go into seller_payouts, and seller_balances() shows what is owed.
--  * Only the platform's own shops see the buyer's name, phone and address; other shops see the order number.
--  * Starts with two sellers: XWAY (default, gets all current products) and EMERALDS.
-- Undo: db/sellers-rollback.sql
begin;

-- ===== tables =====
create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  sku_prefix text not null unique check (sku_prefix ~ '^[A-Z0-9]{2,6}$'),
  logo text,
  phone text check (phone is null or char_length(phone) <= 30),
  telegram text check (telegram is null or char_length(telegram) <= 60),
  status text not null default 'active' check (status in ('active','paused')),
  is_default boolean not null default false,
  is_own boolean not null default false,              -- platform's own shop (consolidation warehouse)
  commission_percent numeric(5,2) not null default 15 check (commission_percent between 0 and 100),
  commission_free_until date,                         -- no commission until this day (first shops)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists sellers_one_default on public.sellers (is_default) where is_default;

create table if not exists public.seller_members (
  seller_id uuid not null references public.sellers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now(),
  primary key (seller_id, user_id)
);
create index if not exists seller_members_user_idx on public.seller_members(user_id);

alter table public.products add column if not exists seller_id uuid references public.sellers(id) on delete restrict;
create index if not exists products_seller_idx on public.products(seller_id);
alter table public.order_items add column if not exists seller_id uuid references public.sellers(id) on delete set null;
create index if not exists order_items_seller_idx on public.order_items(seller_id);

-- One shop's part of one order. Sums are in sum, after look/quantity discounts.
create table if not exists public.seller_orders (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid not null references public.sellers(id) on delete restrict,
  status text not null default 'new' check (status in ('new','confirmed','handed_over','rejected','cancelled')),
  items_count integer not null default 0,
  subtotal numeric(14,0) not null default 0,          -- before discounts
  discount numeric(14,0) not null default 0,          -- look + quantity discount share
  total numeric(14,0) not null default 0,             -- what the shop's items cost the buyer
  order_number bigint,                                -- the buyer's order number (shops that cannot read orders)
  commission_percent numeric(5,2) not null default 0, -- fixed when the part is created
  commission numeric(14,0) not null default 0,        -- platform's share of total
  payout numeric(14,0) not null default 0,            -- total - commission: what the shop gets
  seller_note text check (seller_note is null or char_length(seller_note) <= 500),
  status_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, seller_id)
);
create index if not exists seller_orders_seller_idx on public.seller_orders(seller_id, created_at desc);
alter table public.seller_orders add column if not exists order_number bigint;
alter table public.seller_orders add column if not exists commission_percent numeric(5,2) not null default 0;
alter table public.seller_orders add column if not exists commission numeric(14,0) not null default 0;
alter table public.seller_orders add column if not exists payout numeric(14,0) not null default 0;

-- Money the platform has paid out to a shop. Only the admin writes it; the shop reads its own.
create table if not exists public.seller_payouts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete restrict,
  amount numeric(14,0) not null check (amount > 0 and amount <= 10000000000),
  paid_on date not null default current_date,
  note text check (note is null or char_length(note) <= 300),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists seller_payouts_seller_idx on public.seller_payouts(seller_id, paid_on desc);

-- ===== helpers =====
create or replace function public.is_seller_member(_seller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from seller_members where seller_id = _seller and user_id = auth.uid()) $$;
revoke all on function public.is_seller_member(uuid) from public, anon;
grant execute on function public.is_seller_member(uuid) to authenticated, service_role;

create or replace function public.is_product_seller(_product uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from products p join seller_members m on m.seller_id = p.seller_id
                 where p.id = _product and m.user_id = auth.uid()) $$;
revoke all on function public.is_product_seller(uuid) from public, anon;
grant execute on function public.is_product_seller(uuid) to authenticated, service_role;

-- Shop shows a product when its seller is active (or it has none yet).
create or replace function public.seller_visible(_seller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select _seller is null or exists (select 1 from sellers where id = _seller and status = 'active') $$;
revoke all on function public.seller_visible(uuid) from public;
grant execute on function public.seller_visible(uuid) to anon, authenticated, service_role;

-- ===== grants and row level security =====
grant select on public.sellers to anon, authenticated;
grant insert, update, delete on public.sellers to authenticated;
grant select, insert, delete on public.seller_members to authenticated;
grant select, update on public.seller_orders to authenticated;
grant select, insert, delete on public.seller_payouts to authenticated;
grant all on public.sellers, public.seller_members, public.seller_orders, public.seller_payouts to service_role;
alter table public.sellers enable row level security;
alter table public.seller_members enable row level security;
alter table public.seller_orders enable row level security;
alter table public.seller_payouts enable row level security;

drop policy if exists "public active sellers read" on public.sellers;
create policy "public active sellers read" on public.sellers for select to anon, authenticated using (status = 'active' or public.is_seller_member(id));
drop policy if exists "admin sellers" on public.sellers;
create policy "admin sellers" on public.sellers for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "own membership read" on public.seller_members;
create policy "own membership read" on public.seller_members for select to authenticated using (user_id = auth.uid());
drop policy if exists "admin members" on public.seller_members;
create policy "admin members" on public.seller_members for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "seller own parts read" on public.seller_orders;
create policy "seller own parts read" on public.seller_orders for select to authenticated using (public.is_seller_member(seller_id));
drop policy if exists "admin parts" on public.seller_orders;
create policy "admin parts" on public.seller_orders for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "seller own payouts read" on public.seller_payouts;
create policy "seller own payouts read" on public.seller_payouts for select to authenticated using (public.is_seller_member(seller_id));
drop policy if exists "admin payouts" on public.seller_payouts;
create policy "admin payouts" on public.seller_payouts for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Products: hide paused sellers from the shop; sellers manage their own.
drop policy if exists "public read" on public.products;
create policy "public read" on public.products for select to anon, authenticated using (public.seller_visible(seller_id));
drop policy if exists "seller own products" on public.products;
create policy "seller own products" on public.products for all to authenticated
  using (seller_id is not null and public.is_seller_member(seller_id))
  with check (seller_id is not null and public.is_seller_member(seller_id));

do $$ declare t text; begin
  foreach t in array array['product_images','product_variants','inventory','product_outfit_images'] loop
    execute format('drop policy if exists "seller own rows" on public.%I', t);
    execute format('create policy "seller own rows" on public.%I for all to authenticated using (public.is_product_seller(product_id)) with check (public.is_product_seller(product_id))', t);
  end loop;
end $$;

-- A seller sees its own lines. Only the platform's own shops (is_own) see the buyer's contact in orders;
-- other shops get the order number on their part and bring the items to the warehouse.
drop policy if exists "seller own lines read" on public.order_items;
create policy "seller own lines read" on public.order_items for select to authenticated
  using (seller_id is not null and public.is_seller_member(seller_id));
drop policy if exists "seller orders read" on public.orders;
create policy "seller orders read" on public.orders for select to authenticated
  using (exists (select 1 from seller_orders s join seller_members m on m.seller_id = s.seller_id
                 join sellers sl on sl.id = s.seller_id
                 where s.order_id = orders.id and m.user_id = auth.uid() and sl.is_own));

-- Photos: a seller uploads only into media/seller/<seller id>/...
drop policy if exists "seller media own folder" on storage.objects;
create policy "seller media own folder" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'seller'
         and public.is_seller_member(nullif((storage.foldername(name))[2], '')::uuid))
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'seller'
         and public.is_seller_member(nullif((storage.foldername(name))[2], '')::uuid));

-- ===== triggers =====
-- Products without a seller go to the default one; a seller cannot move a product to another shop.
create or replace function public.product_seller_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seller_id is null then
    select id into new.seller_id from sellers where is_default limit 1;
  end if;
  if tg_op = 'UPDATE' and new.seller_id is distinct from old.seller_id
     and auth.uid() is not null and not public.has_role(auth.uid(),'admin') then
    raise exception 'seller_change_forbidden';
  end if;
  return new;
end $$;
revoke all on function public.product_seller_guard() from public, anon, authenticated;
drop trigger if exists products_seller_guard on public.products;
create trigger products_seller_guard before insert or update of seller_id on public.products
  for each row execute function public.product_seller_guard();

-- Recount one shop's part of one order from its lines.
create or replace function public.refresh_seller_order(_order uuid, _seller uuid) returns void
language plpgsql security definer set search_path = public as $$
declare _cnt integer; _sub numeric; _tot numeric; _ord record; _rate numeric;
begin
  if _order is null or _seller is null then return; end if;
  select coalesce(sum(quantity),0), coalesce(sum(coalesce(original_price, price) * quantity),0), coalesce(sum(price * quantity),0)
    into _cnt, _sub, _tot from order_items where order_id = _order and seller_id = _seller;
  if _cnt = 0 then
    delete from seller_orders where order_id = _order and seller_id = _seller;
    return;
  end if;
  select status::text as status, number, created_at into _ord from orders where id = _order;
  -- The rate in force on the order day: own shops and shops still in their free period pay nothing.
  select case when is_own or (commission_free_until is not null and _ord.created_at::date <= commission_free_until)
              then 0 else commission_percent end
    into _rate from sellers where id = _seller;
  insert into seller_orders(order_id, seller_id, status, items_count, subtotal, discount, total,
                            order_number, commission_percent, commission, payout)
  values (_order, _seller, case when _ord.status = 'cancelled' then 'cancelled' else 'new' end, _cnt, _sub, _sub - _tot, _tot,
          _ord.number, coalesce(_rate,0), round(_tot * coalesce(_rate,0) / 100), _tot - round(_tot * coalesce(_rate,0) / 100))
  on conflict (order_id, seller_id) do update
    set items_count = excluded.items_count, subtotal = excluded.subtotal,
        discount = excluded.discount, total = excluded.total, order_number = excluded.order_number,
        -- the rate stays as it was when the part was created
        commission = round(excluded.total * seller_orders.commission_percent / 100),
        payout = excluded.total - round(excluded.total * seller_orders.commission_percent / 100),
        updated_at = now();
end $$;
revoke all on function public.refresh_seller_order(uuid, uuid) from public, anon, authenticated;

create or replace function public.order_item_seller_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seller_id is null and new.product_id is not null then
    select seller_id into new.seller_id from products where id = new.product_id;
  end if;
  return new;
end $$;
revoke all on function public.order_item_seller_before() from public, anon, authenticated;
drop trigger if exists order_items_seller_before on public.order_items;
create trigger order_items_seller_before before insert on public.order_items
  for each row execute function public.order_item_seller_before();

create or replace function public.order_item_seller_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('INSERT','UPDATE') then perform public.refresh_seller_order(new.order_id, new.seller_id); end if;
  if tg_op in ('DELETE','UPDATE') then
    if tg_op = 'DELETE' or old.seller_id is distinct from new.seller_id or old.order_id is distinct from new.order_id then
      perform public.refresh_seller_order(old.order_id, old.seller_id);
    end if;
  end if;
  return null;
end $$;
revoke all on function public.order_item_seller_after() from public, anon, authenticated;
drop trigger if exists order_items_seller_after on public.order_items;
create trigger order_items_seller_after after insert or delete or update of seller_id, price, original_price, quantity on public.order_items
  for each row execute function public.order_item_seller_after();

-- Whole order cancelled -> every part cancelled; reopened -> parts back to "new".
create or replace function public.order_status_seller_parts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then return null; end if;
  if new.status = 'cancelled' then
    update seller_orders set status = 'cancelled', status_changed_at = now(), updated_at = now() where order_id = new.id;
  elsif old.status = 'cancelled' then
    update seller_orders set status = 'new', status_changed_at = now(), updated_at = now() where order_id = new.id;
  end if;
  return null;
end $$;
revoke all on function public.order_status_seller_parts() from public, anon, authenticated;
drop trigger if exists orders_seller_parts on public.orders;
create trigger orders_seller_parts after update of status on public.orders
  for each row execute function public.order_status_seller_parts();

drop trigger if exists sellers_touch on public.sellers;
create trigger sellers_touch before update on public.sellers for each row execute function public.touch_updated_at();

-- ===== RPCs =====
-- Seller: new / confirmed / handed_over (brought to the warehouse) / rejected (cannot supply; admin decides).
create or replace function public.seller_set_part_status(_part uuid, _status text, _note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if _status not in ('new','confirmed','handed_over','rejected') then raise exception 'invalid_status'; end if;
  select so.id, so.seller_id, so.status into s from seller_orders so where so.id = _part for update;
  if not found or not (public.is_seller_member(s.seller_id) or public.has_role(auth.uid(),'admin')) then
    raise exception 'part_not_found';
  end if;
  if s.status = 'cancelled' then raise exception 'part_cancelled'; end if;
  update seller_orders set status = _status, status_changed_at = now(), updated_at = now(),
         seller_note = coalesce(nullif(left(btrim(coalesce(_note,'')),500),''), seller_note)
   where id = _part;
  return _status;
end $$;
revoke all on function public.seller_set_part_status(uuid, text, text) from public, anon;
grant execute on function public.seller_set_part_status(uuid, text, text) to authenticated;

-- Seller: own shop profile (name, logo, phone, Telegram). Status and commission stay with the admin.
create or replace function public.seller_update_profile(_seller uuid, _name text, _logo text, _phone text, _telegram text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_seller_member(_seller) then raise exception 'forbidden'; end if;
  update sellers set name = btrim(_name), logo = nullif(btrim(coalesce(_logo,'')),''),
         phone = nullif(btrim(coalesce(_phone,'')),''), telegram = nullif(btrim(coalesce(_telegram,'')),'')
   where id = _seller;
end $$;
revoke all on function public.seller_update_profile(uuid, text, text, text, text) from public, anon;
grant execute on function public.seller_update_profile(uuid, text, text, text, text) to authenticated;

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

-- Admin: link an existing site account to a shop by its e-mail.
create or replace function public.admin_add_seller_member(_seller uuid, _email text) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare _uid uuid;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  select id into _uid from auth.users where lower(email) = lower(btrim(coalesce(_email,''))) limit 1;
  if _uid is null then raise exception 'account_not_found'; end if;
  insert into public.seller_members(seller_id, user_id) values (_seller, _uid) on conflict do nothing;
  return _uid;
end $$;
revoke all on function public.admin_add_seller_member(uuid, text) from public, anon;
grant execute on function public.admin_add_seller_member(uuid, text) to authenticated;

-- Admin: e-mails of a shop's accounts (auth.users is not readable from the site).
create or replace function public.admin_seller_members(_seller uuid) returns table(user_id uuid, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  return query select m.user_id, u.email::text, m.created_at from public.seller_members m join auth.users u on u.id = m.user_id
               where m.seller_id = _seller order by m.created_at;
end $$;
revoke all on function public.admin_seller_members(uuid) from public, anon;
grant execute on function public.admin_seller_members(uuid) to authenticated;

-- Admin: move many products to another shop at once.
create or replace function public.admin_move_products(_products uuid[], _seller uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  if not exists (select 1 from sellers where id = _seller) then raise exception 'seller_not_found'; end if;
  update products set seller_id = _seller where id = any(_products[1:1000]) and seller_id is distinct from _seller;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.admin_move_products(uuid[], uuid) from public, anon;
grant execute on function public.admin_move_products(uuid[], uuid) to authenticated;

-- Money per shop: sold and owed. A part counts as earned once the whole order is delivered and the
-- shop did not reject it; parts of open orders are "on the way". Admin sees every shop, a seller only its own.
create or replace function public.seller_balances() returns table(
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

-- ===== starting data =====
insert into public.sellers(name, slug, sku_prefix, is_default, is_own, commission_percent)
values ('XWAY', 'xway', 'XW', true, true, 0), ('EMERALDS', 'emeralds', 'EM', false, true, 0)
on conflict (slug) do nothing;

update public.products set seller_id = (select id from public.sellers where is_default) where seller_id is null;
update public.order_items oi set seller_id = p.seller_id from public.products p
 where oi.product_id = p.id and oi.seller_id is null;
do $$ declare x record; begin
  for x in select distinct order_id, seller_id from public.order_items where seller_id is not null loop
    perform public.refresh_seller_order(x.order_id, x.seller_id);
  end loop;
end $$;
update public.seller_orders so set status = 'cancelled'
  from public.orders o where o.id = so.order_id and o.status = 'cancelled' and so.status <> 'cancelled';

commit;
