-- Checks for db/seller-promo.sql (run after db/tests/supabase-stubs.sql, db/schema.sql, db/hardening.sql,
-- db/quantity-discount.sql, db/order-cancel.sql, db/sellers.sql, db/seller-promo.sql).
-- Last line: ALL SELLER PROMO TESTS PASSED.
-- The quote_outfit copy in db/schema.sql fails on plain Postgres when no site rule fits, so this test
-- puts a plain stand-in in its place: look items at full price, no site rule. Test database only.
create or replace function public.quote_outfit(_items jsonb) returns jsonb language sql stable as $f$
  select jsonb_build_object('ruleId', null, 'discountPercentage', 0, 'items',
    coalesce(jsonb_agg(jsonb_build_object('productId', x.value->>'productId', 'color', coalesce(x.value->>'color', ''),
      'size', x.value->>'size', 'unitPrice', p.price)), '[]'::jsonb))
  from jsonb_array_elements(_items) x join public.products p on p.id = (x.value->>'productId')::uuid
$f$;

do $$
declare _cat uuid; _sa uuid; _sb uuid; _pa uuid; _pb uuid; _ua uuid := gen_random_uuid(); _code uuid;
        r jsonb; n int; _price numeric; _pay numeric;
begin
  insert into auth.users(email) values ('owner@test'); -- the first user becomes admin
  insert into auth.users(id, email) values (_ua, 'a@test');
  insert into sellers(name, slug, sku_prefix) values ('Shop A', 'shop-a', 'SHA') returning id into _sa;
  insert into sellers(name, slug, sku_prefix) values ('Shop B', 'shop-b', 'SHB') returning id into _sb;
  insert into seller_members(seller_id, user_id) values (_sa, _ua);
  insert into categories(slug, name_uz, name_ru, name_en) values ('promo-test', 'T', 'Т', 'T') returning id into _cat;
  insert into products(slug, sku, name_ru, price, category_id, is_active, seller_id, outfit_enabled, outfit_category) values ('pa', 'PA-1', 'Куртка A', 100000, _cat, true, _sa, true, 'accessories') returning id into _pa;
  insert into products(slug, sku, name_ru, price, category_id, is_active, seller_id, outfit_enabled, outfit_category) values ('pb', 'PB-1', 'Брюки B', 200000, _cat, true, _sb, true, 'accessories') returning id into _pb;
  insert into inventory(product_id, quantity) values (_pa, 50), (_pb, 50) on conflict (product_id) do update set quantity = 50;
  insert into product_outfit_images(product_id, color, image_url) values (_pa, '', 'a.png'), (_pb, '', 'b.png');

  -- 1. the shop owner adds a code and a look discount; a stranger can't
  perform set_config('request.jwt.claim.sub', _ua::text, true);
  set local role authenticated;
  _code := seller_add_promo_code(_sa, ' insta20 ', 20, current_date + 10, 1);
  begin
    perform seller_set_look_discount(_sb, 10, 2);
    raise exception 'FAIL 1a: member of A changed B';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if;
  end;
  begin
    perform seller_add_promo_code(_sa, 'INSTA20', 10, null, null);
    raise exception 'FAIL 1b: same code twice';
  exception when raise_exception then if sqlerrm <> 'code_taken' then raise; end if;
  end;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  insert into seller_discounts(seller_id, look_percent, look_min_items) values (_sb, 10, 2);
  raise notice 'ok 1: codes and discounts only by the shop';

  -- 2. the buyer sees the code but not the table
  set local role anon;
  select count(*) into n from check_promo_code('insta20');
  if n <> 1 then raise exception 'FAIL 2a: code not found'; end if;
  begin
    perform 1 from seller_promo_codes;
    raise exception 'FAIL 2b: anon reads codes';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise notice 'ok 2: code check works, list stays closed';

  -- 3. the code cuts only shop A's items; shop B's look discount needs a look of 2+
  set local role anon;
  r := place_order_v2('Тест', '+998901112255', 'Ташкент', '', jsonb_build_array(
         jsonb_build_object('productId', _pa, 'quantity', 1),
         jsonb_build_object('productId', _pb, 'quantity', 1)), 'INSTA20');
  reset role;
  if (r->>'total')::numeric <> 80000 + 200000 or not (r->>'promoApplied')::boolean then raise exception 'FAIL 3a: %', r; end if;
  select price into _price from order_items where order_id = (r->>'id')::uuid and product_id = _pa;
  if _price <> 80000 then raise exception 'FAIL 3b: A price %', _price; end if;
  select payout into _pay from seller_orders where order_id = (r->>'id')::uuid and seller_id = _sa;
  if _pay <> 80000 - round(80000 * 0.15) then raise exception 'FAIL 3c: A payout %', _pay; end if;
  if (select total from orders where id = (r->>'id')::uuid) <> 280000 then raise exception 'FAIL 3d: order total'; end if;
  raise notice 'ok 3: promo on shop A only, payout recounted';

  -- 4. the code had one use
  set local role anon;
  begin
    perform place_order_v2('Тест', '+998901112255', '', '', jsonb_build_array(jsonb_build_object('productId', _pa, 'quantity', 1)), 'INSTA20');
    raise exception 'FAIL 4: used twice';
  exception when raise_exception then if sqlerrm <> 'promo_invalid' then raise; end if;
  end;
  reset role;
  raise notice 'ok 4: max uses kept';

  -- 5. look discount of shop B: the look has 2 items
  set local role anon;
  r := place_order_v2('Тест', '+998901112255', '', '', jsonb_build_array(
         jsonb_build_object('productId', _pa, 'quantity', 1, 'outfitGroupId', 'g1'),
         jsonb_build_object('productId', _pb, 'quantity', 1, 'outfitGroupId', 'g1')), null);
  reset role;
  select price into _price from order_items where order_id = (r->>'id')::uuid and product_id = _pb;
  if _price <> 180000 then raise exception 'FAIL 5a: B look price %', _price; end if;
  select price into _price from order_items where order_id = (r->>'id')::uuid and product_id = _pa;
  if _price <> 100000 then raise exception 'FAIL 5b: A price %', _price; end if;
  set local role anon;
  r := place_order_v2('Тест', '+998901112255', '', '', jsonb_build_array(
         jsonb_build_object('productId', _pb, 'quantity', 1, 'outfitGroupId', 'g2')), null);
  reset role;
  if (r->>'total')::numeric <> 200000 then raise exception 'FAIL 5c: one-item look got a discount %', r; end if;
  raise notice 'ok 5: look discount from 2 items';

  -- 6. a code of a shop not in the cart is refused, and nothing is ordered
  update seller_promo_codes set max_uses = null where id = _code;
  select count(*) into n from orders;
  set local role anon;
  begin
    perform place_order_v2('Тест', '+998901112255', '', '', jsonb_build_array(jsonb_build_object('productId', _pb, 'quantity', 1)), 'INSTA20');
    raise exception 'FAIL 6a';
  exception when raise_exception then if sqlerrm <> 'promo_not_for_cart' then raise; end if;
  end;
  reset role;
  if (select count(*) from orders) <> n then raise exception 'FAIL 6b: order left behind'; end if;
  raise notice 'ok 6: wrong-shop code refused';
end $$;
select 'ALL SELLER PROMO TESTS PASSED' as result;
