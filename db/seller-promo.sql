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
