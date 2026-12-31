-- Checks for db/activity-log.sql. Run after the stubs, schema, hardening, quantity-discount, order-cancel,
-- sellers, seller-promo and activity-log files. Last line: ALL ACTIVITY LOG TESTS PASSED.
do $$
declare _cat uuid; _s uuid; _p uuid; _admin uuid; _u uuid := gen_random_uuid(); n int; r record;
begin
  insert into auth.users(email) values ('boss@test') returning id into _admin; -- first user becomes admin
  insert into auth.users(id, email) values (_u, 'shop@test');
  insert into sellers(name, slug, sku_prefix) values ('Log Shop', 'log-shop', 'LOG') returning id into _s;
  insert into seller_members(seller_id, user_id) values (_s, _u);
  insert into categories(slug, name_uz, name_ru, name_en) values ('log-test', 'T', 'Т', 'T') returning id into _cat;

  -- a seller adds a product and changes its price
  perform set_config('request.jwt.claim.sub', _u::text, true);
  insert into products(slug, sku, name_ru, name_uz, price, category_id, is_active, seller_id)
    values ('log-p', 'LOG-1', 'Рубашка', 'Ko''ylak', 150000, _cat, true, _s) returning id into _p;
  update products set price = 99000 where id = _p;
  update products set popularity = popularity + 1 where id = _p; -- views don't count
  select * into r from activity_log where entity = 'products' and action = 'update';
  assert r.actor_kind = 'seller' and r.actor_email = 'shop@test' and r.seller_id = _s, 'seller update logged with who and shop';
  assert r.changes = '{"price": [150000, 99000]}'::jsonb, 'only the changed field: ' || r.changes::text;
  assert r.title = 'Ko''ylak', 'title is the Uzbek name';
  select count(*) into n from activity_log where entity = 'products';
  assert n = 2, 'insert + one real update, popularity skipped: ' || n;

  -- stock change is tied to the product's shop
  insert into inventory(product_id, quantity) values (_p, 5) on conflict (product_id) do update set quantity = 5;
  update inventory set quantity = 3 where product_id = _p;
  select * into r from activity_log where entity = 'inventory' order by id desc limit 1;
  assert r.seller_id = _s and r.changes = '{"quantity": [5, 3]}'::jsonb, 'stock change logged: ' || r.changes::text;

  -- the admin's change says admin
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  update products set is_active = false where id = _p;
  select * into r from activity_log order by id desc limit 1;
  assert r.actor_kind = 'admin' and r.actor_email = 'boss@test', 'admin change logged as admin';

  -- the bot (service role, no user)
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  update products set is_active = true where id = _p;
  select * into r from activity_log order by id desc limit 1;
  assert r.actor_kind = 'bot', 'service role logged as bot';
  perform set_config('request.jwt.claim.role', '', true);

  -- a delete keeps what was deleted
  delete from inventory where product_id = _p;
  select * into r from activity_log order by id desc limit 1;
  assert r.action = 'delete' and (r.changes ->> 'quantity') = '3', 'delete keeps the old row';
end $$;

-- only admins read the journal, nobody writes to it directly
do $$
declare _u uuid; _admin uuid; n int; ok boolean := false;
begin
  select id into _admin from auth.users where email = 'boss@test';
  select id into _u from auth.users where email = 'shop@test';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', _u::text, true);
  select count(*) into n from activity_log;
  assert n = 0, 'a seller sees nothing in the journal';
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  select count(*) into n from activity_log;
  assert n > 0, 'the admin sees the journal';
  begin
    insert into activity_log(entity, action) values ('products', 'insert');
  exception when insufficient_privilege then ok := true;
  end;
  assert ok, 'nobody can write to the journal directly';
  reset role;
end $$;

select 'ALL ACTIVITY LOG TESTS PASSED';
