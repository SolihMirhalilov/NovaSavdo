-- nuqta: all seller-release SQL in one go, in order. All or nothing: any error undoes everything.
-- Built from: seller-tools, delivery-fee, order-stages, buyer-telegram, weekly-looks, shop-links, seller-promo, assembly-point, order-rate-limit, activity-log.
-- Needs db/sellers.sql first (already on the live database).
begin;

-- ===== db/seller-tools.sql =====
-- Nuqta: seller tools. Run once in the Supabase SQL Editor AFTER db/sellers.sql; safe to run again.
--  * Mini stock: stock per size and colour (product_variants.stock), «+» and «−» with a reason,
--    a stocktake that sets exact counts, a history of every change (who and when), a low-stock threshold per shop.
--    The product's total (inventory.quantity) moves by the same amount, so checkout keeps working as before.
--    A placed order takes the ordered size/colour off; a cancelled order puts it back.
--  * «Оплачено»: a shop marks its part of an order as paid to the shop (trial shops take Payme/Click themselves).
--    seller_balances() leaves such parts out of what the platform owes and nets the shop's commission instead.
--  * Telegram: a shop links its chat with a one-time code; the bot asks for new order parts and sends them.
--  * Import: many products at once from a table (Excel/CSV) or from Instagram post links, as hidden drafts.
--  * Trial report: product views and looks the shop's items were shown in (counted by the site), saved looks, orders.
-- Undo: db/seller-tools-rollback.sql

-- ===== mini stock =====
alter table public.sellers add column if not exists low_stock_threshold integer not null default 2
  check (low_stock_threshold between 0 and 1000);

create table if not exists public.seller_stock_moves (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  seller_id uuid references public.sellers(id) on delete set null,
  size text,
  color text,
  change integer not null,
  quantity_after integer not null,
  reason text not null check (reason in ('incoming','sale_shop','sale_instagram','return','write_off','count',
                                          'order','order_cancel','order_reopen')),
  note text check (note is null or char_length(note) <= 300),
  order_id uuid references public.orders(id) on delete set null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists seller_stock_moves_product_idx on public.seller_stock_moves(product_id, created_at desc);
create index if not exists seller_stock_moves_seller_idx on public.seller_stock_moves(seller_id, created_at desc);
create index if not exists seller_stock_moves_order_idx on public.seller_stock_moves(order_id) where order_id is not null;
create index if not exists product_variants_product_size_color_idx
  on public.product_variants(product_id, coalesce(size,''), coalesce(color,''));

grant select on public.seller_stock_moves to authenticated;
grant all on public.seller_stock_moves to service_role;
alter table public.seller_stock_moves enable row level security;
drop policy if exists "seller own moves read" on public.seller_stock_moves;
create policy "seller own moves read" on public.seller_stock_moves for select to authenticated
  using (public.is_product_seller(product_id));
drop policy if exists "admin moves read" on public.seller_stock_moves;
create policy "admin moves read" on public.seller_stock_moves for select to authenticated
  using (public.has_role(auth.uid(),'admin'));

-- Sizes and colours change only through the functions below, so every change lands in the history.
drop policy if exists "seller own rows" on public.product_variants;

-- One size/colour row of a product, created on first use. Caller holds the product lock.
create or replace function public.stock_variant(_product uuid, _size text, _color text) returns public.product_variants
language plpgsql security definer set search_path = public as $$
declare v product_variants; _sku text;
begin
  select * into v from product_variants
   where product_id = _product and coalesce(size,'') = coalesce(_size,'') and coalesce(color,'') = coalesce(_color,'')
   order by created_at limit 1;
  if found then return v; end if;
  select left(sku || coalesce('-' || _size, '') || coalesce('-' || _color, ''), 90) into _sku from products where id = _product;
  if exists (select 1 from product_variants where sku = _sku) then
    _sku := left(_sku, 80) || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  end if;
  insert into product_variants(product_id, sku, size, color, stock) values (_product, _sku, _size, _color, 0) returning * into v;
  return v;
end $$;
revoke all on function public.stock_variant(uuid, text, text) from public, anon, authenticated;

-- Size/colour must be one the product offers (or empty when it offers none).
create or replace function public.stock_check_option(_product uuid, _size text, _color text) returns void
language plpgsql stable security definer set search_path = public as $$
declare p record;
begin
  select sizes, colors into p from products where id = _product;
  if not found then raise exception 'product_not_found'; end if;
  if coalesce(array_length(p.sizes,1),0) = 0 then
    if _size is not null then raise exception 'invalid_size'; end if;
  elsif _size is null or not (_size = any(p.sizes)) then raise exception 'invalid_size';
  end if;
  if coalesce(array_length(p.colors,1),0) = 0 then
    if _color is not null then raise exception 'invalid_color'; end if;
  elsif _color is null or not (_color = any(p.colors)) then raise exception 'invalid_color';
  end if;
end $$;
revoke all on function public.stock_check_option(uuid, text, text) from public, anon, authenticated;

-- Move the product total by _delta (never below zero), logged in the admin's inventory history too.
create or replace function public.stock_move_total(_product uuid, _delta integer, _reason text, _note text) returns integer
language plpgsql security definer set search_path = public as $$
declare q integer;
begin
  perform set_config('app.stock_reason', case _reason when 'incoming' then 'incoming' when 'return' then 'return' else 'adjustment' end, true);
  perform set_config('app.stock_note', left(coalesce(_note,''),300), true);
  insert into inventory(product_id, quantity) values (_product, 0) on conflict do nothing;
  update inventory set quantity = greatest(quantity + _delta, 0), updated_at = now()
   where product_id = _product returning quantity into q;
  return q;
end $$;
revoke all on function public.stock_move_total(uuid, integer, text, text) from public, anon, authenticated;

-- Seller: «+» / «−» for one size and colour, with a reason.
create or replace function public.seller_stock_move(_product uuid, _size text, _color text, _delta integer,
                                                    _reason text, _note text default null)
returns table(variant_quantity integer, product_quantity integer)
language plpgsql security definer set search_path = public as $$
declare v product_variants; _seller uuid; _q integer; _labels jsonb := '{"incoming":"Приход","sale_shop":"Продажа в своём магазине",
  "sale_instagram":"Продажа в Instagram","return":"Возврат","write_off":"Списание"}';
begin
  if not (public.is_product_seller(_product) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  if _reason not in ('incoming','sale_shop','sale_instagram','return','write_off') then raise exception 'invalid_reason'; end if;
  if _delta is null or _delta = 0 or abs(_delta) > 10000 then raise exception 'invalid_quantity'; end if;
  if (_reason in ('incoming','return') and _delta < 0) or (_reason in ('sale_shop','sale_instagram','write_off') and _delta > 0) then
    raise exception 'invalid_direction';
  end if;
  _size := nullif(btrim(coalesce(_size,'')),''); _color := nullif(btrim(coalesce(_color,'')),'');
  perform public.stock_check_option(_product, _size, _color);
  perform pg_advisory_xact_lock(hashtext('stock:' || _product::text));
  v := public.stock_variant(_product, _size, _color);
  if v.stock + _delta < 0 then raise exception 'negative_stock'; end if;
  update product_variants set stock = stock + _delta where id = v.id returning stock into _q;
  product_quantity := public.stock_move_total(_product, _delta, _reason,
                        coalesce(nullif(btrim(coalesce(_note,'')),''), _labels->>_reason));
  select seller_id into _seller from products where id = _product;
  insert into seller_stock_moves(product_id, variant_id, seller_id, size, color, change, quantity_after, reason, note)
  values (_product, v.id, _seller, _size, _color, _delta, _q, _reason, nullif(left(btrim(coalesce(_note,'')),300),''));
  variant_quantity := _q;
  return next;
end $$;
revoke all on function public.seller_stock_move(uuid, text, text, integer, text, text) from public, anon;
grant execute on function public.seller_stock_move(uuid, text, text, integer, text, text) to authenticated;

-- Seller: stocktake. Sets the exact count of each size/colour given; the product total becomes their sum.
-- _rows: [{"size": "M", "color": "Qora", "quantity": 3}, ...]
create or replace function public.seller_stock_count(_product uuid, _rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare r jsonb; v product_variants; _size text; _color text; _n integer; _seller uuid; _total integer; _old integer;
begin
  if not (public.is_product_seller(_product) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  if jsonb_typeof(_rows) <> 'array' or jsonb_array_length(_rows) = 0 or jsonb_array_length(_rows) > 200 then
    raise exception 'invalid_rows';
  end if;
  perform pg_advisory_xact_lock(hashtext('stock:' || _product::text));
  select seller_id into _seller from products where id = _product;
  for r in select * from jsonb_array_elements(_rows) loop
    _size := nullif(btrim(coalesce(r->>'size','')),''); _color := nullif(btrim(coalesce(r->>'color','')),'');
    perform public.stock_check_option(_product, _size, _color);
    begin _n := (r->>'quantity')::integer; exception when others then raise exception 'invalid_quantity'; end;
    if _n is null or _n < 0 or _n > 100000 then raise exception 'invalid_quantity'; end if;
    v := public.stock_variant(_product, _size, _color);
    if v.stock <> _n then
      update product_variants set stock = _n where id = v.id;
      insert into seller_stock_moves(product_id, variant_id, seller_id, size, color, change, quantity_after, reason)
      values (_product, v.id, _seller, _size, _color, _n - v.stock, _n, 'count');
    end if;
  end loop;
  select coalesce(sum(stock),0) into _total from product_variants where product_id = _product;
  select coalesce((select quantity from inventory where product_id = _product), 0) into _old;
  if _total <> _old then perform public.stock_move_total(_product, _total - _old, 'count', 'Пересчёт по размерам'); end if;
  return _total;
end $$;
revoke all on function public.seller_stock_count(uuid, jsonb) from public, anon;
grant execute on function public.seller_stock_count(uuid, jsonb) to authenticated;

-- A placed order takes its size/colour off (checkout already took it off the product total).
create or replace function public.order_item_stock_variant() returns trigger
language plpgsql security definer set search_path = public as $$
declare v product_variants; _num bigint; _q integer;
begin
  if new.product_id is null then return null; end if;
  select * into v from product_variants
   where product_id = new.product_id and coalesce(size,'') = coalesce(new.size,'') and coalesce(color,'') = coalesce(new.color,'')
   order by created_at limit 1;
  if not found then return null; end if;
  select number into _num from orders where id = new.order_id;
  _q := greatest(v.stock - new.quantity, 0);
  update product_variants set stock = _q where id = v.id;
  insert into seller_stock_moves(product_id, variant_id, seller_id, size, color, change, quantity_after, reason, note, order_id)
  values (new.product_id, v.id, new.seller_id, v.size, v.color, _q - v.stock, _q, 'order', 'Заказ #' || _num, new.order_id);
  return null;
end $$;
revoke all on function public.order_item_stock_variant() from public, anon, authenticated;
drop trigger if exists order_items_stock_variant on public.order_items;
create trigger order_items_stock_variant after insert on public.order_items
  for each row execute function public.order_item_stock_variant();

-- Cancelled order: sizes/colours go back. Reopened: taken off again.
create or replace function public.order_status_stock_variants() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; _q integer;
begin
  if new.status is not distinct from old.status then return null; end if;
  if new.status = 'cancelled' then
    for r in select m.variant_id, m.product_id, m.seller_id, m.size, m.color, sum(m.change) as net
               from seller_stock_moves m where m.order_id = new.id and m.variant_id is not null
                and m.reason in ('order','order_cancel','order_reopen')
              group by 1,2,3,4,5 having sum(m.change) < 0 loop
      update product_variants set stock = stock - r.net where id = r.variant_id returning stock into _q;
      insert into seller_stock_moves(product_id, variant_id, seller_id, size, color, change, quantity_after, reason, note, order_id)
      values (r.product_id, r.variant_id, r.seller_id, r.size, r.color, -r.net, _q, 'order_cancel', 'Отмена заказа #' || new.number, new.id);
    end loop;
  elsif old.status = 'cancelled' then
    for r in select oi.product_id, oi.seller_id, oi.quantity, v.id as variant_id, v.size, v.color, v.stock
               from order_items oi join product_variants v on v.product_id = oi.product_id
                and coalesce(v.size,'') = coalesce(oi.size,'') and coalesce(v.color,'') = coalesce(oi.color,'')
              where oi.order_id = new.id loop
      _q := greatest(r.stock - r.quantity, 0);
      update product_variants set stock = _q where id = r.variant_id;
      insert into seller_stock_moves(product_id, variant_id, seller_id, size, color, change, quantity_after, reason, note, order_id)
      values (r.product_id, r.variant_id, r.seller_id, r.size, r.color, _q - r.stock, _q, 'order_reopen', 'Заказ #' || new.number || ' снова открыт', new.id);
    end loop;
  end if;
  return null;
end $$;
revoke all on function public.order_status_stock_variants() from public, anon, authenticated;
drop trigger if exists orders_stock_variants on public.orders;
create trigger orders_stock_variants after update of status on public.orders
  for each row execute function public.order_status_stock_variants();

-- Seller: the plain «Остаток» box stays for products without sizes on record; with sizes the count goes through
-- «+»/«−» or the stocktake, so the total always matches the sizes.
create or replace function public.seller_set_stock(_product uuid, _quantity integer) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_product_seller(_product) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  if _quantity is null or _quantity < 0 or _quantity > 100000 then raise exception 'invalid_quantity'; end if;
  if exists (select 1 from product_variants where product_id = _product)
     and _quantity is distinct from (select quantity from inventory where product_id = _product) then
    raise exception 'stock_by_size';
  end if;
  perform set_config('app.stock_reason', 'adjustment', true);
  perform set_config('app.stock_note', 'Продавец', true);
  insert into inventory(product_id, quantity) values (_product, _quantity)
    on conflict (product_id) do update set quantity = excluded.quantity, updated_at = now();
  return _quantity;
end $$;
revoke all on function public.seller_set_stock(uuid, integer) from public, anon;
grant execute on function public.seller_set_stock(uuid, integer) to authenticated;

-- Seller: low-stock threshold of the own shop.
create or replace function public.seller_set_low_stock(_seller uuid, _threshold integer) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_seller_member(_seller) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  if _threshold is null or _threshold < 0 or _threshold > 1000 then raise exception 'invalid_quantity'; end if;
  update sellers set low_stock_threshold = _threshold where id = _seller;
  return _threshold;
end $$;
revoke all on function public.seller_set_low_stock(uuid, integer) from public, anon;
grant execute on function public.seller_set_low_stock(uuid, integer) to authenticated;

-- ===== «Оплачено» =====
alter table public.seller_orders add column if not exists paid_at timestamptz;
alter table public.seller_orders add column if not exists paid_method text
  check (paid_method is null or paid_method in ('payme','click','cash','card','transfer','other'));
alter table public.seller_orders add column if not exists paid_by uuid references auth.users(id) on delete set null;

-- Seller: the buyer paid this part to the shop (or undo the mark).
create or replace function public.seller_set_part_paid(_part uuid, _paid boolean, _method text default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare s record; _at timestamptz;
begin
  select so.id, so.seller_id, so.status into s from seller_orders so where so.id = _part for update;
  if not found or not (public.is_seller_member(s.seller_id) or public.has_role(auth.uid(),'admin')) then
    raise exception 'part_not_found';
  end if;
  if coalesce(_paid, false) then
    if s.status in ('cancelled','rejected') then raise exception 'part_cancelled'; end if;
    if _method is null or _method not in ('payme','click','cash','card','transfer','other') then raise exception 'invalid_method'; end if;
    update seller_orders set paid_at = coalesce(paid_at, now()), paid_method = _method, paid_by = auth.uid(), updated_at = now()
     where id = _part returning paid_at into _at;
  else
    update seller_orders set paid_at = null, paid_method = null, paid_by = null, updated_at = now() where id = _part;
  end if;
  return _at;
end $$;
revoke all on function public.seller_set_part_paid(uuid, boolean, text) from public, anon;
grant execute on function public.seller_set_part_paid(uuid, boolean, text) to authenticated;

-- Money per shop, now aware of parts the shop was paid for itself:
-- the platform owes the payout of parts it collected, minus the commission of parts the shop collected.
drop function if exists public.seller_balances();
create function public.seller_balances() returns table(
  seller_id uuid, seller_name text, is_own boolean,
  earned_total numeric, earned_commission numeric, earned_payout numeric, collected_by_shop numeric,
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
      sum(so.payout) filter (where o.status = 'delivered' and so.paid_at is null) as ep,
      sum(so.total) filter (where o.status = 'delivered' and so.paid_at is not null) as cs,
      sum(so.commission) filter (where o.status = 'delivered' and so.paid_at is not null) as cc,
      sum(so.total) filter (where o.status not in ('delivered','cancelled')) as pt,
      sum(so.payout) filter (where o.status not in ('delivered','cancelled') and so.paid_at is null) as pp
    from seller_orders so join orders o on o.id = so.order_id
    where so.status not in ('rejected','cancelled')
    group by so.seller_id),
  pay as (select sp.seller_id, sum(sp.amount) as paid from seller_payouts sp group by sp.seller_id)
  select s.id, s.name, s.is_own,
         coalesce(p.et,0), coalesce(p.ec,0), coalesce(p.ep,0), coalesce(p.cs,0), coalesce(p.pt,0), coalesce(p.pp,0),
         coalesce(pay.paid,0), coalesce(p.ep,0) - coalesce(p.cc,0) - coalesce(pay.paid,0)
    from sellers s left join p on p.seller_id = s.id left join pay on pay.seller_id = s.id
   where _admin or public.is_seller_member(s.id)
   order by s.name;
end $$;
revoke all on function public.seller_balances() from public, anon;
grant execute on function public.seller_balances() to authenticated;

-- ===== Telegram: new order parts to the shop's chat =====
create table if not exists public.seller_telegram (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  chat_id bigint not null,
  linked_at timestamptz not null default now()
);
create table if not exists public.seller_telegram_codes (
  code text primary key check (code ~ '^[a-f0-9]{16}$'),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '1 day'
);
alter table public.seller_orders add column if not exists notified_at timestamptz;
grant select on public.seller_telegram to authenticated;
grant all on public.seller_telegram, public.seller_telegram_codes to service_role;
alter table public.seller_telegram enable row level security;
alter table public.seller_telegram_codes enable row level security;
drop policy if exists "seller own telegram read" on public.seller_telegram;
create policy "seller own telegram read" on public.seller_telegram for select to authenticated
  using (public.is_seller_member(seller_id) or public.has_role(auth.uid(),'admin'));

-- Seller: a one-time code for «/start seller_<code>» in the bot (valid one day).
create or replace function public.seller_telegram_code(_seller uuid) returns text
language plpgsql security definer set search_path = public as $$
declare _code text := substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 16);
begin
  if not (public.is_seller_member(_seller) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  delete from seller_telegram_codes where seller_id = _seller or expires_at < now();
  insert into seller_telegram_codes(code, seller_id) values (_code, _seller);
  return _code;
end $$;
revoke all on function public.seller_telegram_code(uuid) from public, anon;
grant execute on function public.seller_telegram_code(uuid) to authenticated;

create or replace function public.seller_telegram_unlink(_seller uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_seller_member(_seller) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  delete from seller_telegram where seller_id = _seller;
end $$;
revoke all on function public.seller_telegram_unlink(uuid) from public, anon;
grant execute on function public.seller_telegram_unlink(uuid) to authenticated;

-- Bot (service key only): link the chat that sent «/start seller_<code>». Returns the shop name, or null.
create or replace function public.bot_link_seller_chat(_code text, _chat bigint) returns text
language plpgsql security definer set search_path = public as $$
declare _seller uuid; _name text;
begin
  delete from seller_telegram_codes where code = lower(btrim(coalesce(_code,''))) and expires_at > now()
  returning seller_id into _seller;
  if _seller is null or _chat is null then return null; end if;
  insert into seller_telegram(seller_id, chat_id) values (_seller, _chat)
    on conflict (seller_id) do update set chat_id = excluded.chat_id, linked_at = now();
  select name into _name from sellers where id = _seller;
  return _name;
end $$;
revoke all on function public.bot_link_seller_chat(text, bigint) from public, anon, authenticated;
grant execute on function public.bot_link_seller_chat(text, bigint) to service_role;

-- Bot (service key only): Telegram gives a group a new id when it becomes a supergroup; keep the link.
create or replace function public.bot_move_seller_chat(_from bigint, _to bigint) returns integer
language plpgsql security definer set search_path = public as $$
declare _n integer;
begin
  if _from is null or _to is null then return 0; end if;
  update seller_telegram set chat_id = _to where chat_id = _from;
  get diagnostics _n = row_count;
  return _n;
end $$;
revoke all on function public.bot_move_seller_chat(bigint, bigint) from public, anon, authenticated;
grant execute on function public.bot_move_seller_chat(bigint, bigint) to service_role;

-- Bot (service key only): new order parts of linked shops from the last day, each handed out once.
-- The group gets the buyer's first name only: no phone and no address (delivery stays with Nuqta).
drop function if exists public.bot_take_seller_notifications(integer);
create or replace function public.bot_take_seller_notifications(_limit integer default 20) returns table(
  part_id uuid, chat_id bigint, seller_name text, is_own boolean, order_number bigint, total numeric,
  items jsonb, created_at timestamptz, buyer_name text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select so.id from seller_orders so join seller_telegram t on t.seller_id = so.seller_id
     where so.notified_at is null and so.status = 'new' and so.created_at > now() - interval '1 day'
     order by so.created_at limit least(greatest(coalesce(_limit,20),1),50)
     for update of so skip locked),
  upd as (update seller_orders so set notified_at = now() from picked where so.id = picked.id returning so.*)
  select u.id, t.chat_id, s.name, s.is_own, u.order_number, u.total,
         coalesce((select jsonb_agg(jsonb_build_object('name', oi.name, 'size', oi.size, 'color', oi.color, 'quantity', oi.quantity))
                     from order_items oi where oi.order_id = u.order_id and oi.seller_id = u.seller_id), '[]'::jsonb),
         u.created_at,
         nullif(left(split_part(btrim(coalesce(o.customer_name,'')), ' ', 1), 40), '')
    from upd u join sellers s on s.id = u.seller_id join seller_telegram t on t.seller_id = u.seller_id
    left join orders o on o.id = u.order_id
   order by u.created_at;
end $$;
revoke all on function public.bot_take_seller_notifications(integer) from public, anon, authenticated;
grant execute on function public.bot_take_seller_notifications(integer) to service_role;

-- Bot: a button in the shop's group. «delivered» = the shop brought the item to the Nuqta warehouse
-- (part → handed_over), «out_of_stock» = the shop has no such item (part → rejected). Only the group linked
-- to that shop can press them, and only while the part is new or confirmed.
create or replace function public.bot_seller_part_action(_part uuid, _chat bigint, _action text, _by text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s record; _new text;
begin
  _new := case _action when 'delivered' then 'handed_over' when 'out_of_stock' then 'rejected' end;
  if _new is null then return jsonb_build_object('ok', false, 'error', 'invalid_action'); end if;
  select so.id, so.status, so.seller_id into s from seller_orders so
    join seller_telegram t on t.seller_id = so.seller_id and t.chat_id = _chat
   where so.id = _part for update of so;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if s.status = _new then return jsonb_build_object('ok', true, 'status', _new, 'already', true); end if;
  if s.status not in ('new','confirmed') then return jsonb_build_object('ok', false, 'error', 'status', 'status', s.status); end if;
  update seller_orders set status = _new, status_changed_at = now(), updated_at = now(),
         seller_note = coalesce(seller_note, left('Telegram: ' || coalesce(nullif(btrim(_by),''),'группа'), 500))
   where id = _part;
  return jsonb_build_object('ok', true, 'status', _new);
end $$;
revoke all on function public.bot_seller_part_action(uuid, bigint, text, text) from public, anon, authenticated;
grant execute on function public.bot_seller_part_action(uuid, bigint, text, text) to service_role;

-- Bot: the evening report for each linked group, once a day from 21:00 Tashkent time. The bot asks every
-- minute; each group gets one report a day, so a missed minute is caught up on the next run.
alter table public.seller_telegram add column if not exists last_report_on date;
create or replace function public.bot_take_daily_reports(_hour integer default 21) returns table(
  chat_id bigint, seller_name text, is_own boolean, report jsonb)
language plpgsql security definer set search_path = public as $$
declare _now timestamp := now() at time zone 'Asia/Tashkent'; _day date := (now() at time zone 'Asia/Tashkent')::date;
  _from timestamptz; _to timestamptz;
begin
  if extract(hour from _now) < least(greatest(coalesce(_hour,21),0),23) then return; end if;
  _from := _day::timestamp at time zone 'Asia/Tashkent';
  _to := (_day + 1)::timestamp at time zone 'Asia/Tashkent';
  return query
  with picked as (
    update seller_telegram t set last_report_on = _day
     where t.last_report_on is distinct from _day
       and exists (select 1 from sellers s where s.id = t.seller_id and s.status = 'active')
    returning t.seller_id, t.chat_id)
  select p.chat_id, s.name, s.is_own, jsonb_build_object(
    'day', _day,
    'orders', (select count(*) from seller_orders so where so.seller_id = s.id and so.created_at >= _from and so.created_at < _to
                 and so.status not in ('cancelled','rejected')),
    'cancelled', (select count(*) from seller_orders so where so.seller_id = s.id and so.created_at >= _from and so.created_at < _to
                 and so.status in ('cancelled','rejected')),
    'revenue', coalesce((select sum(so.total) from seller_orders so where so.seller_id = s.id and so.created_at >= _from
                 and so.created_at < _to and so.status not in ('cancelled','rejected')), 0),
    'items', coalesce((select sum(oi.quantity) from order_items oi join seller_orders so on so.order_id = oi.order_id and so.seller_id = oi.seller_id
                 where oi.seller_id = s.id and so.created_at >= _from and so.created_at < _to and so.status not in ('cancelled','rejected')), 0),
    'waiting', (select count(*) from seller_orders so where so.seller_id = s.id and so.status in ('new','confirmed')),
    'views', coalesce((select sum(d.views) from product_daily_stats d join products pr on pr.id = d.product_id
                 where pr.seller_id = s.id and d.day = _day), 0),
    'look_shows', coalesce((select sum(d.look_shows) from product_daily_stats d join products pr on pr.id = d.product_id
                 where pr.seller_id = s.id and d.day = _day), 0),
    'low', coalesce((select jsonb_agg(x) from (
        select pr.name_ru as name, nullif(concat_ws(', ', v.size, v.color), '') as option, v.stock as quantity
          from product_variants v join products pr on pr.id = v.product_id
         where pr.seller_id = s.id and pr.is_active and v.stock <= s.low_stock_threshold
        union all
        select pr.name_ru, null, coalesce(i.quantity, 0)
          from products pr left join inventory i on i.product_id = pr.id
         where pr.seller_id = s.id and pr.is_active and coalesce(i.quantity, 0) <= s.low_stock_threshold
           and not exists (select 1 from product_variants v where v.product_id = pr.id)
        order by 3, 1 limit 10) x), '[]'::jsonb))
  from picked p join sellers s on s.id = p.seller_id;
end $$;
revoke all on function public.bot_take_daily_reports(integer) from public, anon, authenticated;
grant execute on function public.bot_take_daily_reports(integer) to service_role;

-- ===== import: many products at once =====
-- _rows: [{"name","price","old_price","category","sizes":[],"colors":[],"stock","description","images":[],"instagram","sku"}]
-- category is a category slug or its Russian name. Products are created hidden unless _publish.
create or replace function public.seller_import_products(_seller uuid, _rows jsonb, _publish boolean default false,
                                                         _category uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; i integer := 0; _ok integer := 0; _errs jsonb := '[]'; _cat uuid; _name text; _price numeric; _old numeric;
  _sku text; _prefix text; _id uuid; _stock integer; _img text; _n integer; _ig text; _sizes text[]; _colors text[];
begin
  if not (public.is_seller_member(_seller) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  if jsonb_typeof(_rows) <> 'array' or jsonb_array_length(_rows) = 0 then raise exception 'invalid_rows'; end if;
  if jsonb_array_length(_rows) > 300 then raise exception 'too_many_rows'; end if;
  select sku_prefix into _prefix from sellers where id = _seller;
  for r in select * from jsonb_array_elements(_rows) loop
    i := i + 1;
    begin
      _ig := nullif(btrim(coalesce(r->>'instagram','')),'');
      if _ig is not null and _ig !~* '^https://(www\.)?instagram\.com/(p|reel|tv)/[A-Za-z0-9_-]{4,40}/?(\?.*)?$' then
        raise exception 'invalid_instagram';
      end if;
      _name := left(nullif(btrim(coalesce(r->>'name','')),''), 200);
      if _name is null and _ig is not null then _name := 'Товар из Instagram'; end if;
      if _name is null then raise exception 'no_name'; end if;
      begin
        _price := coalesce(nullif(regexp_replace(coalesce(r->>'price',''), '[^0-9]', '', 'g'),'')::numeric, case when _ig is not null then 0 end);
        _old := nullif(regexp_replace(coalesce(r->>'old_price',''), '[^0-9]', '', 'g'),'')::numeric;
        _stock := coalesce(nullif(regexp_replace(coalesce(r->>'stock',''), '[^0-9]', '', 'g'),'')::integer, 0);
      exception when others then raise exception 'invalid_number'; end;
      if _price is null then raise exception 'no_price'; end if;
      if _price > 1000000000 or _stock > 100000 or (_old is not null and _old > 1000000000) then raise exception 'invalid_number'; end if;
      if _old is not null and _old <= _price then _old := null; end if;
      _cat := null;
      if nullif(btrim(coalesce(r->>'category','')),'') is not null then
        select id into _cat from categories
         where slug = lower(btrim(r->>'category')) or lower(name_ru) = lower(btrim(r->>'category')) or lower(name_uz) = lower(btrim(r->>'category'))
         order by (slug = lower(btrim(r->>'category'))) desc limit 1;
        if _cat is null then raise exception 'unknown_category'; end if;
      end if;
      _cat := coalesce(_cat, _category);
      if _cat is null then raise exception 'no_category'; end if;
      select coalesce(array_agg(distinct left(btrim(x),30)) filter (where btrim(x) <> ''), '{}') into _sizes
        from jsonb_array_elements_text(case when jsonb_typeof(r->'sizes') = 'array' then r->'sizes' else '[]' end) x;
      select coalesce(array_agg(distinct left(btrim(x),30)) filter (where btrim(x) <> ''), '{}') into _colors
        from jsonb_array_elements_text(case when jsonb_typeof(r->'colors') = 'array' then r->'colors' else '[]' end) x;
      _sku := nullif(upper(btrim(coalesce(r->>'sku',''))),'');
      if _sku is not null and _sku !~ '^[A-Z0-9][A-Z0-9_-]{1,39}$' then raise exception 'invalid_sku'; end if;
      _sku := coalesce(_sku, _prefix || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 7)));
      if exists (select 1 from products where sku = _sku) then raise exception 'sku_taken'; end if;
      insert into products(slug, sku, name_ru, description_ru, category_id, price, old_price, sizes, colors, is_active, seller_id, specs)
      values (coalesce(nullif(btrim(left(regexp_replace(lower(_name), '[^a-z0-9]+', '-', 'g'), 50), '-'), ''), 'item') || '-' || substr(md5(gen_random_uuid()::text),1,8),
              _sku, _name, left(coalesce(r->>'description',''), 5000), _cat, _price, _old, _sizes, _colors,
              coalesce(_publish,false) and _price > 0, _seller,
              case when _ig is not null then jsonb_build_object('instagram', _ig) else '{}'::jsonb end)
      returning id into _id;
      insert into inventory(product_id, quantity) values (_id, _stock) on conflict (product_id) do update set quantity = excluded.quantity;
      _n := 0;
      for _img in select x from jsonb_array_elements_text(case when jsonb_typeof(r->'images') = 'array' then r->'images' else '[]' end) x loop
        if _img ~* '^https://[^\s<>"]+$' and char_length(_img) <= 1000 and _n < 10 then
          insert into product_images(product_id, url, sort_order) values (_id, _img, _n);
          _n := _n + 1;
        end if;
      end loop;
      _ok := _ok + 1;
    exception when others then
      _errs := _errs || jsonb_build_object('row', i, 'error', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('created', _ok, 'errors', _errs);
end $$;
revoke all on function public.seller_import_products(uuid, jsonb, boolean, uuid) from public, anon;
grant execute on function public.seller_import_products(uuid, jsonb, boolean, uuid) to authenticated;

-- ===== trial report: views and looks counted by the site =====
create table if not exists public.product_daily_stats (
  product_id uuid not null references public.products(id) on delete cascade,
  day date not null default current_date,
  views integer not null default 0,
  look_shows integer not null default 0,
  primary key (product_id, day)
);
grant all on public.product_daily_stats to service_role;
alter table public.product_daily_stats enable row level security;
drop policy if exists "admin stats read" on public.product_daily_stats;
create policy "admin stats read" on public.product_daily_stats for select to authenticated
  using (public.has_role(auth.uid(),'admin'));
grant select on public.product_daily_stats to authenticated;

-- Site: product pages opened and products shown inside a look (each browser counts a product once a day).
create or replace function public.track_product_events(_views uuid[], _looks uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into product_daily_stats(product_id, day, views, look_shows)
  select p.id, (now() at time zone 'Asia/Tashkent')::date, (p.id = any(coalesce(_views[1:20],'{}')))::int, (p.id = any(coalesce(_looks[1:40],'{}')))::int
    from products p
   where p.is_active and p.id = any(coalesce(_views[1:20],'{}') || coalesce(_looks[1:40],'{}'))
  on conflict (product_id, day) do update
    set views = product_daily_stats.views + excluded.views,
        look_shows = product_daily_stats.look_shows + excluded.look_shows;
end $$;
revoke all on function public.track_product_events(uuid[], uuid[]) from public;
grant execute on function public.track_product_events(uuid[], uuid[]) to anon, authenticated;

-- Seller: the shop's trial in numbers since it joined (at most the last 120 days).
create or replace function public.seller_trial_report(_seller uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s record; _since date; _out jsonb;
begin
  if not (public.is_seller_member(_seller) or public.has_role(auth.uid(),'admin')) then raise exception 'forbidden'; end if;
  select * into s from sellers where id = _seller;
  if not found then raise exception 'seller_not_found'; end if;
  _since := greatest(s.created_at::date, current_date - 120);
  with prods as (select id, name_ru, is_active from products where seller_id = _seller),
  st as (select d.product_id, sum(d.views) as v, sum(d.look_shows) as l
           from product_daily_stats d join prods p on p.id = d.product_id where d.day >= _since group by d.product_id),
  sold as (select oi.product_id, sum(oi.quantity) as q from order_items oi
             join seller_orders so on so.order_id = oi.order_id and so.seller_id = oi.seller_id
            where oi.seller_id = _seller and so.status not in ('cancelled','rejected') and so.created_at::date >= _since
            group by oi.product_id),
  parts as (select * from seller_orders where seller_id = _seller and created_at::date >= _since)
  select jsonb_build_object(
    'since', _since,
    'free_until', s.commission_free_until,
    'days_left', case when s.commission_free_until is null then null else greatest(s.commission_free_until - current_date, 0) end,
    'commission_percent', s.commission_percent,
    'is_own', s.is_own,
    'products', (select count(*) from prods),
    'products_active', (select count(*) from prods where is_active),
    'views', coalesce((select sum(v) from st),0),
    'look_shows', coalesce((select sum(l) from st),0),
    'saved_looks', (select count(*) from saved_outfits o
                     where o.created_at::date >= _since
                       and exists (select 1 from prods p where o.selected_items::text like '%' || p.id::text || '%')),
    'orders', (select count(*) from parts where status not in ('cancelled','rejected')),
    'orders_cancelled', (select count(*) from parts where status in ('cancelled','rejected')),
    'items_sold', coalesce((select sum(q) from sold),0),
    'revenue', coalesce((select sum(total) from parts where status not in ('cancelled','rejected')),0),
    'top', coalesce((select jsonb_agg(t order by t.score desc) from (
              select p.id, p.name_ru as name, coalesce(st.v,0) as views, coalesce(st.l,0) as look_shows, coalesce(sold.q,0) as sold,
                     coalesce(st.v,0) + coalesce(st.l,0) + 20 * coalesce(sold.q,0) as score
                from prods p left join st on st.product_id = p.id left join sold on sold.product_id = p.id
               order by score desc limit 5) t where t.score > 0), '[]'::jsonb)
  ) into _out;
  return _out;
end $$;
revoke all on function public.seller_trial_report(uuid) from public, anon;
grant execute on function public.seller_trial_report(uuid) to authenticated;


-- ===== db/delivery-fee.sql =====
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

-- ===== db/order-stages.sql =====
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

-- ===== db/buyer-telegram.sql =====
-- Order steps to the buyer in Telegram (vision doc, MVP 1: «Каждый этап приходит в Telegram»).
-- 1. After the order (or in «Мои заказы») the buyer taps «Получать этапы в Telegram». The site asks
--    order_telegram_code(order, phone) for a one-time code and opens t.me/<bot>?start=order_<code>.
-- 2. The bot links that chat to the order (bot_link_order_chat) and answers with the order number.
-- 3. Every minute the bot's Cron Trigger (the same scheduled() that sends shops their orders,
--    bots/nuqta-tg-bot/buyer-patch.mjs) calls bot_take_buyer_steps: linked orders whose step moved on
--    since the last message, each handed out once. Nothing is queued by triggers, so place_order and
--    the admin pages stay as they are.
-- Steps, as in src/lib/orderStages.ts: 0 received, 1 confirmed, 2 bought in China (left China),
-- 3 in cargo, 4 delivered, -1 cancelled. The order is as far as its slowest item.
-- Needs db/order-stages.sql. Safe to run twice. Rollback: db/buyer-telegram-rollback.sql.

create table if not exists public.order_telegram (
  order_id uuid primary key references public.orders(id) on delete cascade,
  chat_id bigint not null,
  last_step smallint not null default 0,
  linked_at timestamptz not null default now(),
  notified_at timestamptz
);
create table if not exists public.order_telegram_codes (
  code text primary key check (code ~ '^[a-f0-9]{16}$'),
  order_id uuid not null references public.orders(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);
alter table public.order_telegram enable row level security;
alter table public.order_telegram_codes enable row level security;
revoke all on public.order_telegram, public.order_telegram_codes from anon, authenticated;
grant all on public.order_telegram, public.order_telegram_codes to service_role;
grant select on public.order_telegram to authenticated;
drop policy if exists "order telegram admin read" on public.order_telegram;
create policy "order telegram admin read" on public.order_telegram for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Where the order is now, the same rule as orderStep() in src/lib/orderStages.ts.
create or replace function public.order_buyer_step(_order uuid) returns smallint
language sql stable security definer set search_path = public as $$
  select case
    when o.status = 'cancelled' then -1
    when o.status = 'delivered' then 4
    else coalesce((
      select min(case
        when i.delivery_stage = 'delivered' then 4
        when i.delivery_stage = 'cargo' then 3
        when i.china_departed_at is not null then 2
        when o.status in ('new', 'pending') then 0
        else 1 end)
      from order_items i where i.order_id = o.id),
      case when o.status in ('new', 'pending') then 0 else 1 end)
  end::smallint
  from orders o where o.id = _order
$$;
revoke all on function public.order_buyer_step(uuid) from public, anon, authenticated;
grant execute on function public.order_buyer_step(uuid) to service_role;

-- Buyer's device: a one-time code for «/start order_<code>». The phone must match, like my_order_statuses.
create or replace function public.order_telegram_code(_order uuid, _phone text) returns text
language plpgsql security definer set search_path = public as $$
declare _code text := substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 16);
begin
  if not exists (select 1 from orders where id = _order and phone = btrim(coalesce(_phone, '')) and status <> 'cancelled') then
    raise exception 'order_not_found';
  end if;
  delete from order_telegram_codes where order_id = _order or expires_at < now();
  insert into order_telegram_codes(code, order_id) values (_code, _order);
  return _code;
end $$;
revoke all on function public.order_telegram_code(uuid, text) from public;
grant execute on function public.order_telegram_code(uuid, text) to anon, authenticated, service_role;

-- Bot (service key only): link the chat that sent «/start order_<code>». Returns the order number and
-- step, or null when the code is unknown or expired. The current step is taken as already told.
create or replace function public.bot_link_order_chat(_code text, _chat bigint)
returns table(order_number bigint, step smallint)
language plpgsql security definer set search_path = public as $$
declare _order uuid; _step smallint;
begin
  delete from order_telegram_codes where code = lower(btrim(coalesce(_code, ''))) and expires_at > now()
  returning order_id into _order;
  if _order is null or _chat is null then return; end if;
  _step := public.order_buyer_step(_order);
  insert into order_telegram(order_id, chat_id, last_step) values (_order, _chat, greatest(_step, 0))
    on conflict (order_id) do update set chat_id = excluded.chat_id, linked_at = now();
  return query select o.number, _step from orders o where o.id = _order;
end $$;
revoke all on function public.bot_link_order_chat(text, bigint) from public, anon, authenticated;
grant execute on function public.bot_link_order_chat(text, bigint) to service_role;

-- Bot (service key only): linked orders whose step moved on (or that were cancelled) since the last
-- message, each handed out once. Orders older than 60 days are left alone.
create or replace function public.bot_take_buyer_steps(_limit integer default 20)
returns table(order_id uuid, chat_id bigint, order_number bigint, step smallint, items jsonb)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with cur as (
    select t.order_id, t.chat_id, t.last_step, public.order_buyer_step(t.order_id) as now_step
      from order_telegram t join orders o on o.id = t.order_id
     where o.created_at > now() - interval '60 days' and t.last_step between 0 and 3
     for update of t skip locked),
  moved as (
    select * from cur where now_step > last_step or now_step = -1
     limit least(greatest(coalesce(_limit, 20), 1), 50)),
  upd as (
    update order_telegram t set last_step = case when m.now_step = -1 then 9 else m.now_step end, notified_at = now()
      from moved m where t.order_id = m.order_id returning t.order_id)
  select m.order_id, m.chat_id, o.number, m.now_step,
         coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'color', i.color, 'quantity', i.quantity))
                     from order_items i where i.order_id = m.order_id), '[]'::jsonb)
    from moved m join upd u on u.order_id = m.order_id join orders o on o.id = m.order_id;
end $$;
revoke all on function public.bot_take_buyer_steps(integer) from public, anon, authenticated;
grant execute on function public.bot_take_buyer_steps(integer) to service_role;

-- ===== db/weekly-looks.sql =====
-- «Образы недели»: ready looks the admin picks for the home page (vision doc, MVP 1).
-- Each look is an ordered list of products (with an optional colour); the shop shows it as one
-- flat-lay with a «Собрать этот образ» button that opens the builder with these items.
--
-- items: jsonb array of {"productId": uuid, "color": text|null}, at most 8.
-- Anyone reads active looks; only admins see inactive ones and write.
-- Safe to run twice. Rollback: db/weekly-looks-rollback.sql.

create table if not exists public.weekly_looks (
  id uuid primary key default gen_random_uuid(),
  title_ru text not null check (char_length(btrim(title_ru)) between 1 and 80),
  title_uz text check (title_uz is null or char_length(title_uz) <= 80),
  title_en text check (title_en is null or char_length(title_en) <= 80),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 8),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists weekly_looks_order on public.weekly_looks (is_active, sort_order, created_at desc);

alter table public.weekly_looks enable row level security;

drop policy if exists "weekly looks public read" on public.weekly_looks;
create policy "weekly looks public read" on public.weekly_looks
  for select to anon, authenticated using (is_active);

drop policy if exists "weekly looks admin read" on public.weekly_looks;
create policy "weekly looks admin read" on public.weekly_looks
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "weekly looks admin write" on public.weekly_looks;
create policy "weekly looks admin write" on public.weekly_looks
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

grant select on public.weekly_looks to anon, authenticated;
grant insert, update, delete on public.weekly_looks to authenticated;
grant all on public.weekly_looks to service_role;

drop trigger if exists weekly_looks_touch on public.weekly_looks;
create trigger weekly_looks_touch before update on public.weekly_looks
  for each row execute function public.touch_updated_at();

-- ===== db/shop-links.sql =====
-- Shop link with a visit counter (vision doc, MVP 2): every shop gets its page /shop/<slug>
-- and posts it in stories; nuqta counts visits so the admin sees whether a free shop keeps
-- its promise to advertise nuqta.
--
-- Counted: a visit to /shop/<slug> (source 'page') and any page opened with ?from=<slug>
-- (source 'ref', for links to one item or a look). The browser counts one visit per shop per
-- tab session. Only daily totals are kept: no IP, no device, no account.
--
-- Needs db/sellers.sql first. Safe to run twice. Rollback: db/shop-links-rollback.sql.

create table if not exists public.seller_link_daily (
  seller_id uuid not null references public.sellers(id) on delete cascade,
  day date not null default current_date,
  source text not null check (source in ('page', 'ref')),
  visits integer not null default 0 check (visits >= 0),
  primary key (seller_id, day, source)
);

alter table public.seller_link_daily enable row level security;

drop policy if exists "link visits admin read" on public.seller_link_daily;
create policy "link visits admin read" on public.seller_link_daily
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "link visits seller read" on public.seller_link_daily;
create policy "link visits seller read" on public.seller_link_daily
  for select to authenticated using (public.is_seller_member(seller_id));

revoke all on public.seller_link_daily from anon, authenticated;
grant select on public.seller_link_daily to authenticated;
grant all on public.seller_link_daily to service_role;

-- Anyone may count a visit, only through this function, only for an active shop.
-- A day's counter stops at 100 000 visits per source, so a script can't inflate it without bound.
create or replace function public.log_seller_visit(_slug text, _source text)
returns void language plpgsql security definer set search_path = public as $$
declare _seller uuid;
begin
  if _source not in ('page', 'ref') then return; end if;
  select id into _seller from sellers where slug = lower(btrim(coalesce(_slug, ''))) and status = 'active';
  if _seller is null then return; end if;
  insert into seller_link_daily(seller_id, day, source, visits) values (_seller, current_date, _source, 1)
  on conflict (seller_id, day, source) do update
    set visits = least(seller_link_daily.visits + 1, 100000);
end $$;
revoke all on function public.log_seller_visit(text, text) from public;
grant execute on function public.log_seller_visit(text, text) to anon, authenticated, service_role;

-- Visits per shop over a period, for the admin (all shops) and for a shop (its own row only).
create or replace function public.seller_link_visits(_from date, _to date)
returns table(seller_id uuid, page_visits bigint, ref_visits bigint)
language sql stable security invoker set search_path = public as $$
  select d.seller_id,
         coalesce(sum(d.visits) filter (where d.source = 'page'), 0),
         coalesce(sum(d.visits) filter (where d.source = 'ref'), 0)
  from seller_link_daily d
  where d.day between coalesce(_from, '2000-01-01') and coalesce(_to, current_date)
  group by d.seller_id
$$;
revoke all on function public.seller_link_visits(date, date) from public;
grant execute on function public.seller_link_visits(date, date) to authenticated, service_role;

-- ===== db/seller-promo.sql =====
-- Shop discounts (vision doc, MVP 2: «скидка на образ и промокоды продавца»).
-- 1. seller_discounts: one row per shop. look_percent off the shop's items when the buyer takes them
--    as part of a look of at least look_min_items items (the look can mix shops).
-- 2. seller_promo_codes: codes a shop hands out (Instagram, Telegram). A code gives percent off that
--    shop's items only, for a set period and, if set, a number of uses.
-- 3. place_order_v2 = place_order + the shop discounts. It calls place_order unchanged, then for each of
--    a shop's lines takes the best of: the price place_order gave (site look or quantity discount), the
--    shop's look price, the promo price. Discounts never add up, as in db/quantity-discount.sql.
--    The shop pays for its own discount: its part and payout are recounted by the db/sellers.sql trigger.
-- The site calls place_order_v2 and falls back to place_order while this file has not been run.
-- Needs db/sellers.sql. Safe to run twice. Rollback: db/seller-promo-rollback.sql.

create table if not exists public.seller_discounts (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  look_percent integer not null default 0 check (look_percent between 0 and 50),
  look_min_items integer not null default 2 check (look_min_items between 2 and 10),
  updated_at timestamptz not null default now()
);
create table if not exists public.seller_promo_codes (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{4,20}$'),
  percent integer not null check (percent between 1 and 50),
  starts_at date not null default current_date,
  ends_at date not null default (current_date + 30),
  max_uses integer check (max_uses is null or max_uses between 1 and 100000),
  uses integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);
create index if not exists seller_promo_codes_seller_idx on public.seller_promo_codes(seller_id, created_at desc);
alter table public.order_items add column if not exists seller_discount_percent integer not null default 0
  check (seller_discount_percent between 0 and 50);
alter table public.order_items add column if not exists promo_code_id uuid references public.seller_promo_codes(id) on delete set null;

alter table public.seller_discounts enable row level security;
alter table public.seller_promo_codes enable row level security;
revoke all on public.seller_discounts, public.seller_promo_codes from anon, authenticated;
grant select on public.seller_discounts to anon, authenticated;
grant select on public.seller_promo_codes to authenticated;
grant all on public.seller_discounts, public.seller_promo_codes to service_role;
-- Look discounts are public (the cart shows them); codes are seen only by their shop and the admin.
drop policy if exists "seller discounts public read" on public.seller_discounts;
create policy "seller discounts public read" on public.seller_discounts for select to anon, authenticated using (look_percent > 0 or public.is_seller_member(seller_id) or public.has_role(auth.uid(), 'admin'));
drop policy if exists "promo codes own read" on public.seller_promo_codes;
create policy "promo codes own read" on public.seller_promo_codes for select to authenticated using (public.is_seller_member(seller_id) or public.has_role(auth.uid(), 'admin'));

create or replace function public.can_manage_seller(_seller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_seller_member(_seller) or public.has_role(auth.uid(), 'admin') $$;
revoke all on function public.can_manage_seller(uuid) from public, anon;
grant execute on function public.can_manage_seller(uuid) to authenticated;

-- Shop cabinet: set the look discount (0 turns it off).
create or replace function public.seller_set_look_discount(_seller uuid, _percent integer, _min_items integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_manage_seller(_seller) then raise exception 'forbidden'; end if;
  insert into seller_discounts(seller_id, look_percent, look_min_items) values (_seller, coalesce(_percent, 0), coalesce(_min_items, 2))
    on conflict (seller_id) do update set look_percent = excluded.look_percent, look_min_items = excluded.look_min_items, updated_at = now();
end $$;
revoke all on function public.seller_set_look_discount(uuid, integer, integer) from public, anon;
grant execute on function public.seller_set_look_discount(uuid, integer, integer) to authenticated;

-- Shop cabinet: add a code. Returns its id. Errors: forbidden, code_taken, and the table's checks.
create or replace function public.seller_add_promo_code(_seller uuid, _code text, _percent integer, _ends date, _max_uses integer)
returns uuid language plpgsql security definer set search_path = public as $$
declare _id uuid;
begin
  if not public.can_manage_seller(_seller) then raise exception 'forbidden'; end if;
  if (select count(*) from seller_promo_codes where seller_id = _seller) >= 200 then raise exception 'too_many_codes'; end if;
  begin
    insert into seller_promo_codes(seller_id, code, percent, ends_at, max_uses)
      values (_seller, upper(btrim(coalesce(_code, ''))), _percent, coalesce(_ends, current_date + 30), _max_uses)
      returning id into _id;
  exception when unique_violation then raise exception 'code_taken';
  end;
  return _id;
end $$;
revoke all on function public.seller_add_promo_code(uuid, text, integer, date, integer) from public, anon;
grant execute on function public.seller_add_promo_code(uuid, text, integer, date, integer) to authenticated;

-- Shop cabinet: switch a code on or off (codes are not deleted, so old orders keep their link).
create or replace function public.seller_set_promo_code_active(_id uuid, _active boolean) returns void
language plpgsql security definer set search_path = public as $$
declare _seller uuid;
begin
  select seller_id into _seller from seller_promo_codes where id = _id;
  if _seller is null or not public.can_manage_seller(_seller) then raise exception 'forbidden'; end if;
  update seller_promo_codes set is_active = coalesce(_active, false) where id = _id;
end $$;
revoke all on function public.seller_set_promo_code_active(uuid, boolean) from public, anon;
grant execute on function public.seller_set_promo_code_active(uuid, boolean) to authenticated;

-- A code that works today, or no row.
create or replace function public.promo_code_live(_code text)
returns table(id uuid, seller_id uuid, percent integer)
language sql stable security definer set search_path = public as $$
  select c.id, c.seller_id, c.percent
    from seller_promo_codes c join sellers s on s.id = c.seller_id
   where c.code = upper(btrim(coalesce(_code, ''))) and c.is_active and s.status = 'active'
     and current_date between c.starts_at and c.ends_at
     and (c.max_uses is null or c.uses < c.max_uses)
$$;
revoke all on function public.promo_code_live(text) from public, anon, authenticated;

-- Checkout: does this code work? Returns the shop and the percent, or no row.
create or replace function public.check_promo_code(_code text)
returns table(seller_id uuid, seller_name text, seller_slug text, percent integer)
language sql stable security definer set search_path = public as $$
  select l.seller_id, s.name, s.slug, l.percent from public.promo_code_live(_code) l join sellers s on s.id = l.seller_id
$$;
revoke all on function public.check_promo_code(text) from public;
grant execute on function public.check_promo_code(text) to anon, authenticated;

-- Checkout: the order with shop discounts. Same answer as place_order, plus promoApplied.
create or replace function public.place_order_v2(_name text, _phone text, _address text, _comment text, _items jsonb, _promo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r jsonb; _order uuid; _pr_id uuid; _pr_seller uuid; _pr_pct integer; _shop_items boolean := false; _used boolean := false; _total numeric; l record;
  _look_sizes jsonb := '{}'::jsonb; it jsonb; _g text; _look_n integer; _best numeric; _pct integer; _promo_id uuid;
  _look_price numeric; _promo_price numeric; _has_qty_col boolean;
begin
  if _promo is not null and btrim(_promo) <> '' then
    select c.id, c.seller_id, c.percent into _pr_id, _pr_seller, _pr_pct from public.promo_code_live(_promo) c;
    if _pr_id is null then raise exception 'promo_invalid'; end if;
  end if;

  r := public.place_order(_name, _phone, _address, _comment, _items);
  _has_qty_col := exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'order_items' and column_name = 'quantity_discount_percent');
  _order := (r->>'id')::uuid;

  -- how many items each look has, by product/size/colour line
  if jsonb_typeof(_items) = 'array' then
    for it in select * from jsonb_array_elements(_items) loop
      _g := nullif(left(coalesce(it->>'outfitGroupId', ''), 80), '');
      if _g is not null then
        _look_sizes := jsonb_set(_look_sizes, array[_g], to_jsonb(coalesce((_look_sizes->>_g)::integer, 0) + coalesce((it->>'quantity')::integer, 0)));
      end if;
    end loop;
  end if;

  for l in
    select oi.id, oi.seller_id, oi.product_id, oi.size, oi.color, oi.price, coalesce(oi.original_price, oi.price) as base,
           d.look_percent, d.look_min_items
      from order_items oi left join seller_discounts d on d.seller_id = oi.seller_id
     where oi.order_id = _order and oi.seller_id is not null
  loop
    _best := l.price; _pct := 0; _promo_id := null;
    if coalesce(l.look_percent, 0) > 0 then
      select max((_look_sizes->>left(x.value->>'outfitGroupId', 80))::integer) into _look_n
        from jsonb_array_elements(_items) x
       where x.value->>'productId' = l.product_id::text and left(coalesce(x.value->>'size', ''), 30) = coalesce(l.size, '')
         and left(coalesce(x.value->>'color', ''), 30) = coalesce(l.color, '') and nullif(x.value->>'outfitGroupId', '') is not null;
      if coalesce(_look_n, 0) >= l.look_min_items then
        _look_price := round(l.base * (100 - l.look_percent) / 100.0);
        if _look_price < _best then _best := _look_price; _pct := l.look_percent; end if;
      end if;
    end if;
    if _pr_id is not null and _pr_seller = l.seller_id then
      _promo_price := round(l.base * (100 - _pr_pct) / 100.0);
      if _promo_price < _best then _best := _promo_price; _pct := _pr_pct; _promo_id := _pr_id; _used := true; end if;
      _shop_items := true;
    end if;
    if _best < l.price then
      update order_items set price = _best, seller_discount_percent = _pct, promo_code_id = _promo_id,
             outfit_rule_id = null, outfit_discount_percent = 0
       where id = l.id;
      if _has_qty_col then
        execute 'update public.order_items set quantity_discount_percent = 0 where id = $1' using l.id;
      end if;
    end if;
  end loop;

  if _pr_id is not null and not _shop_items then raise exception 'promo_not_for_cart'; end if;
  if _used then
    update seller_promo_codes set uses = uses + 1 where id = _pr_id and (max_uses is null or uses < max_uses);
    if not found then raise exception 'promo_invalid'; end if;
  end if;

  select coalesce(sum(price * quantity), 0) into _total from order_items where order_id = _order;
  if _total <> (r->>'total')::numeric then
    -- recount the delivery fee too, where db/delivery-fee.sql has been run
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'delivery_fee') then
      execute 'update public.orders set delivery_fee = null where id = $1' using _order;
    end if;
    update orders set total = _total where id = _order;
  end if;
  return r || jsonb_build_object('total', _total, 'promoApplied', _used);
end $$;
revoke all on function public.place_order_v2(text, text, text, text, jsonb, text) from public;
grant execute on function public.place_order_v2(text, text, text, text, jsonb, text) to anon, authenticated, service_role;

-- ===== db/assembly-point.sql =====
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

-- ===== db/order-rate-limit.sql =====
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

-- ===== db/activity-log.sql =====
-- Journal for the main admin: who added or changed what (products, stock, prices, shop orders, discounts, shops).
-- One row per change. Updates keep only the fields that changed, as {"field": [old, new]}.
-- Who: the signed-in account (admin or a shop's member), "bot" for the Telegram bot / server, "system" otherwise.
-- Only admins can read it. Nobody can write to it directly; the triggers below fill it.
-- Run after the other seller files: tables that don't exist yet are skipped, run this file again after adding them.
-- Rollback: db/activity-log-rollback.sql

create table if not exists public.activity_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_email text,
  actor_kind text not null default 'system' check (actor_kind in ('admin', 'seller', 'bot', 'system')),
  seller_id uuid references public.sellers (id) on delete set null,
  entity text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  row_id text,
  title text,
  changes jsonb not null default '{}'::jsonb
);

create index if not exists activity_log_at_idx on public.activity_log (at desc);
create index if not exists activity_log_seller_idx on public.activity_log (seller_id, at desc);
create index if not exists activity_log_actor_idx on public.activity_log (actor, at desc);

alter table public.activity_log enable row level security;
drop policy if exists "admin read" on public.activity_log;
create policy "admin read" on public.activity_log
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
revoke insert, update, delete on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

create or replace function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  _old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  _row jsonb := coalesce(_new, _old);
  _skip text[] := array['updated_at', 'created_at', 'popularity', 'status_changed_at'];
  _changes jsonb := '{}'::jsonb;
  _key text;
  _uid uuid := auth.uid();
  _kind text;
  _seller uuid;
  _title text;
  _product jsonb;
begin
  if tg_op = 'UPDATE' then
    for _key in select jsonb_object_keys(_new) loop
      if not (_key = any(_skip)) and (_new -> _key) is distinct from (_old -> _key) then
        _changes := _changes || jsonb_build_object(_key, jsonb_build_array(_old -> _key, _new -> _key));
      end if;
    end loop;
    if _changes = '{}'::jsonb then return null; end if;
  end if;

  -- which shop and what to call the row
  if tg_table_name = 'products' then
    _seller := (_row ->> 'seller_id')::uuid;
    _title := coalesce(nullif(_row ->> 'name_uz', ''), _row ->> 'name_ru');
  elsif tg_table_name in ('inventory', 'product_variants') then
    select to_jsonb(p) into _product from products p where p.id = (_row ->> 'product_id')::uuid;
    _seller := (_product ->> 'seller_id')::uuid;
    _title := coalesce(nullif(_product ->> 'name_uz', ''), _product ->> 'name_ru')
      || coalesce(' (' || nullif(concat_ws(', ', _row ->> 'size', _row ->> 'color'), '') || ')', '');
  elsif tg_table_name = 'sellers' then
    _seller := (_row ->> 'id')::uuid;
    _title := _row ->> 'name';
  elsif tg_table_name = 'seller_orders' then
    _seller := (_row ->> 'seller_id')::uuid;
    _title := '#' || coalesce(_row ->> 'order_number', '');
  else
    _seller := (_row ->> 'seller_id')::uuid;
    _title := coalesce(_row ->> 'name', _row ->> 'code', _row ->> 'title');
  end if;

  if _uid is not null then
    _kind := case when public.has_role(_uid, 'admin') then 'admin' else 'seller' end;
  elsif coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                 nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then
    _kind := 'bot';
  else
    _kind := 'system';
  end if;

  insert into activity_log (actor, actor_email, actor_kind, seller_id, entity, action, row_id, title, changes)
  values (
    _uid,
    (select email from auth.users where id = _uid),
    _kind,
    case when exists (select 1 from sellers where id = _seller) then _seller end,
    tg_table_name,
    lower(tg_op),
    coalesce(_row ->> 'id', _row ->> 'product_id'),
    left(_title, 200),
    case when tg_op = 'UPDATE' then _changes
         when tg_op = 'INSERT' then _new - _skip
         else _old - _skip end
  );
  return null;
end;
$$;

revoke all on function public.log_activity() from public, anon, authenticated;

-- Attach to every table that exists now. Buyers' own orders (orders, order_items) are not logged.
do $$
declare
  _t text;
begin
  foreach _t in array array[
    'products', 'inventory', 'product_variants', 'sellers', 'seller_members',
    'seller_orders', 'seller_payouts', 'seller_discounts', 'seller_promo_codes'
  ] loop
    if to_regclass('public.' || _t) is not null then
      execute format('drop trigger if exists log_activity on public.%I', _t);
      execute format(
        'create trigger log_activity after insert or update or delete on public.%I for each row execute function public.log_activity()',
        _t);
    end if;
  end loop;
end;
$$;

commit;
