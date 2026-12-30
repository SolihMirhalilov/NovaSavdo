-- Checks for db/order-stages.sql (run after db/tests/supabase-stubs.sql, db/schema.sql,
-- db/order-cancel.sql, db/order-stages.sql). Last line: ALL ORDER STAGES TESTS PASSED.
do $$
declare _cat uuid; _p uuid; r jsonb; n int; st text;
begin
  insert into categories(slug, name_uz, name_ru, name_en) values ('stage-test', 'T', 'Т', 'T') returning id into _cat;
  insert into products(slug, sku, name_ru, price, category_id, is_active) values ('st-1', 'ST-1', 'Куртка', 100000, _cat, true) returning id into _p;
  insert into inventory(product_id, quantity) values (_p, 10) on conflict (product_id) do update set quantity = 10;
  r := place_order('Тест', '+998901112233', 'Ташкент', '', jsonb_build_array(jsonb_build_object('productId', _p, 'quantity', 1, 'size', 'M')));
  update order_items set delivery_stage = 'cargo', china_departed_at = '2027-01-03' where order_id = (r->>'id')::uuid;

  set local role anon;
  select count(*), max(delivery_stage) into n, st from my_order_item_stages(array[(r->>'id')::uuid], '+998901112233');
  if n <> 1 or st <> 'cargo' then raise exception 'FAIL 1: % rows, stage %', n, st; end if;
  select count(*) into n from my_order_item_stages(array[(r->>'id')::uuid], '+998900000000');
  if n <> 0 then raise exception 'FAIL 2: wrong phone saw % rows', n; end if;
  begin
    perform 1 from order_items;
    raise exception 'FAIL 3: anon reads order_items directly';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise notice 'ok: buyer sees stages with the right phone only';
end $$;
select 'ALL ORDER STAGES TESTS PASSED' as result;
