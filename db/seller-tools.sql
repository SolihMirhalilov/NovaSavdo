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
begin;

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

commit;
