-- Checks for db/delivery-fee.sql on a throwaway Postgres 16 with Supabase stand-ins:
--   createdb nuqta_test
--   for f in db/tests/supabase-stubs.sql db/schema.sql db/hardening.sql db/quantity-discount.sql \
--            db/order-cancel.sql db/delivery-fee.sql db/tests/delivery-fee.test.sql; do
--     psql -v ON_ERROR_STOP=1 -q -d nuqta_test -f "$f" || break; done
-- The last line printed should be ALL DELIVERY FEE TESTS PASSED.
-- Places real orders through place_order, as the shop does, and reads the fee back.
do $$
declare
  _cat uuid; _cheap uuid; _dear uuid; r jsonb; fee numeric; tot numeric;
begin
  insert into categories(slug, name_uz, name_ru, name_en) values ('delivery-test', 'Test', 'Тест', 'Test') returning id into _cat;
  insert into products(slug, sku, name_ru, price, category_id, is_active) values ('dt-cheap', 'DT-1', 'Футболка', 200000, _cat, true) returning id into _cheap;
  insert into products(slug, sku, name_ru, price, category_id, is_active) values ('dt-dear', 'DT-2', 'Куртка', 700000, _cat, true) returning id into _dear;
  insert into inventory(product_id, quantity) values (_cheap, 100), (_dear, 100)
    on conflict (product_id) do update set quantity = excluded.quantity;

  -- 1) Below 700 000: the buyer pays 25 000 for delivery; total stays the goods.
  r := place_order('Тест', '+998901112233', 'Ташкент', '', jsonb_build_array(jsonb_build_object('productId', _cheap, 'quantity', 1)));
  select delivery_fee, total into fee, tot from orders where id = (r->>'id')::uuid;
  if fee <> 25000 then raise exception 'FAIL 1: fee % for 200 000', fee; end if;
  if tot <> 200000 then raise exception 'FAIL 1: total % changed', tot; end if;
  raise notice 'ok 1: 25 000 below the line';

  -- 2) Exactly 700 000: free.
  r := place_order('Тест', '+998901112233', 'Ташкент', '', jsonb_build_array(jsonb_build_object('productId', _dear, 'quantity', 1)));
  select delivery_fee into fee from orders where id = (r->>'id')::uuid;
  if fee <> 0 then raise exception 'FAIL 2: fee % for 700 000', fee; end if;
  raise notice 'ok 2: free at 700 000';

  -- 3) An admin edits the total later: the fee the buyer was shown stays.
  r := place_order('Тест', '+998901112233', 'Ташкент', '', jsonb_build_array(jsonb_build_object('productId', _cheap, 'quantity', 4)));
  select delivery_fee into fee from orders where id = (r->>'id')::uuid;
  if fee <> 0 then raise exception 'FAIL 3: fee % for 800 000', fee; end if;
  update orders set total = 100000 where id = (r->>'id')::uuid;
  select delivery_fee into fee from orders where id = (r->>'id')::uuid;
  if fee <> 0 then raise exception 'FAIL 3: fee changed to % after an edit', fee; end if;
  raise notice 'ok 3: fee kept after the admin edits the total';

  -- 4) A negative fee is refused.
  begin
    update orders set delivery_fee = -1 where id = (r->>'id')::uuid;
    raise exception 'FAIL 4: negative fee saved';
  exception when check_violation then raise notice 'ok 4: negative fee refused';
  end;

  -- 5) No order is left without a fee once it has a total.
  if exists (select 1 from orders where total > 0 and delivery_fee is null) then raise exception 'FAIL 5: order without a fee'; end if;
  raise notice 'ok 5: every order with a total has a fee';
end $$;
select 'ALL DELIVERY FEE TESTS PASSED' as result;
