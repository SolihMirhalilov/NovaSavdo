-- Checks for db/assembly-point.sql (run after db/tests/supabase-stubs.sql, db/schema.sql, db/hardening.sql,
-- db/quantity-discount.sql, db/order-cancel.sql, db/sellers.sql, db/assembly-point.sql).
-- Last line: ALL ASSEMBLY POINT TESTS PASSED.
do $$
declare _admin uuid := gen_random_uuid(); _ua uuid := gen_random_uuid(); _own uuid; _sa uuid; _cat uuid; _po uuid; _pa uuid;
        r jsonb; _part uuid; b record; n int;
begin
  insert into auth.users(id, email) values (_admin, 'admin@test'); -- the first user becomes admin
  insert into auth.users(id, email) values (_ua, 'shop@test');
  insert into sellers(name, slug, sku_prefix, is_own) values ('Nuqta', 'nuqta-own', 'NQO', true) returning id into _own;
  insert into sellers(name, slug, sku_prefix) values ('Shop A', 'shop-a', 'SHA') returning id into _sa;
  insert into seller_members(seller_id, user_id) values (_sa, _ua);
  insert into categories(slug, name_uz, name_ru, name_en) values ('ap-test', 'T', 'Т', 'T') returning id into _cat;
  insert into products(slug, sku, name_ru, price, category_id, is_active, seller_id) values ('po', 'PO-1', 'Своя', 100000, _cat, true, _own) returning id into _po;
  insert into products(slug, sku, name_ru, price, category_id, is_active, seller_id) values ('pa', 'PA-1', 'Чужая', 100000, _cat, true, _sa) returning id into _pa;
  insert into inventory(product_id, quantity) values (_po, 5), (_pa, 5) on conflict (product_id) do update set quantity = 5;
  r := place_order('Тест', '+998901112277', 'Ташкент', '', jsonb_build_array(
         jsonb_build_object('productId', _po, 'quantity', 1), jsonb_build_object('productId', _pa, 'quantity', 1)));
  select id into _part from seller_orders where order_id = (r->>'id')::uuid and seller_id = _sa;

  -- 1. the shop sees the point but can't mark its part received or read the board
  insert into assembly_points(name, address, hours) values ('Склад XWAY', 'Ташкент, тестовый адрес 1', '10:00–19:00');
  perform set_config('request.jwt.claim.sub', _ua::text, true);
  set local role authenticated;
  select count(*) into n from assembly_points;
  if n <> 1 then raise exception 'FAIL 1a: shop sees % points', n; end if;
  begin
    perform admin_set_part_received(_part, true);
    raise exception 'FAIL 1b: shop marked itself received';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if;
  end;
  begin
    perform * from admin_assembly_board(30);
    raise exception 'FAIL 1c: shop reads the board';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if;
  end;
  reset role;
  raise notice 'ok 1: shop sees the point only';

  -- 2. the board: own shop counts as here, shop A waits; after marking, the order is ready
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  set local role authenticated;
  select * into b from admin_assembly_board(30) where order_id = (r->>'id')::uuid;
  if b.received <> 1 or b.waiting <> 1 or b.ready then raise exception 'FAIL 2a: % % %', b.received, b.waiting, b.ready; end if;
  perform admin_set_part_received(_part, true);
  select * into b from admin_assembly_board(30) where order_id = (r->>'id')::uuid;
  if not b.ready or b.waiting <> 0 then raise exception 'FAIL 2b: not ready after receiving'; end if;
  reset role;
  if (select status from seller_orders where id = _part) <> 'handed_over' then raise exception 'FAIL 2c: status not handed_over'; end if;
  raise notice 'ok 2: board counts parts, ready after receiving';

  -- 3. a part older than 24 hours and not received is late; undo works
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  set local role authenticated;
  perform admin_set_part_received(_part, false);
  reset role;
  update orders set created_at = now() - interval '30 hours' where id = (r->>'id')::uuid;
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  set local role authenticated;
  select * into b from admin_assembly_board(30) where order_id = (r->>'id')::uuid;
  if b.late <> 1 then raise exception 'FAIL 3: late %', b.late; end if;
  reset role;
  raise notice 'ok 3: late after 24 hours';
end $$;
select 'ALL ASSEMBLY POINT TESTS PASSED' as result;
