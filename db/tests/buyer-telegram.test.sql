-- Checks for db/buyer-telegram.sql (run after db/tests/supabase-stubs.sql, db/schema.sql,
-- db/order-cancel.sql, db/order-stages.sql, db/buyer-telegram.sql). Last line: ALL BUYER TELEGRAM TESTS PASSED.
do $$
declare _cat uuid; _p uuid; r jsonb; _o uuid; _code text; n int; _num bigint; _step smallint; _items jsonb;
begin
  insert into categories(slug, name_uz, name_ru, name_en) values ('tg-test', 'T', 'Т', 'T') returning id into _cat;
  insert into products(slug, sku, name_ru, price, category_id, is_active) values ('tg-1', 'TG-1', 'Куртка', 100000, _cat, true) returning id into _p;
  insert into inventory(product_id, quantity) values (_p, 10) on conflict (product_id) do update set quantity = 10;
  r := place_order('Тест', '+998901112244', 'Ташкент', '', jsonb_build_array(jsonb_build_object('productId', _p, 'quantity', 1, 'size', 'M')));
  _o := (r->>'id')::uuid;

  -- 1. the buyer gets a code only with the order's phone, and can't read the tables
  set local role anon;
  begin
    perform order_telegram_code(_o, '+998900000000');
    raise exception 'FAIL 1a: wrong phone got a code';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  _code := order_telegram_code(_o, '+998901112244');
  if _code !~ '^[a-f0-9]{16}$' then raise exception 'FAIL 1b: code %', _code; end if;
  begin
    perform 1 from order_telegram_codes;
    raise exception 'FAIL 1c: anon reads codes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform bot_take_buyer_steps(5);
    raise exception 'FAIL 1d: anon runs the bot function';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise notice 'ok 1: code only with the right phone; tables and bot functions closed';

  -- 2. the bot links the chat; the code works once; nothing to send yet
  set local role service_role;
  select order_number, step into _num, _step from bot_link_order_chat(_code, 777);
  if _num is null or _step <> 0 then raise exception 'FAIL 2a: %, %', _num, _step; end if;
  select count(*) into n from bot_link_order_chat(_code, 888);
  if n <> 0 then raise exception 'FAIL 2b: code used twice'; end if;
  select count(*) into n from bot_take_buyer_steps(5);
  if n <> 0 then raise exception 'FAIL 2c: % rows before any change', n; end if;
  reset role;
  raise notice 'ok 2: chat linked once, quiet until the order moves';

  -- 3. each step goes out once; the order is as far as its slowest item
  update orders set status = 'confirmed' where id = _o;
  set local role service_role;
  select step, items into _step, _items from bot_take_buyer_steps(5);
  if _step <> 1 or jsonb_array_length(_items) <> 1 then raise exception 'FAIL 3a: step %', _step; end if;
  select count(*) into n from bot_take_buyer_steps(5);
  if n <> 0 then raise exception 'FAIL 3b: step sent twice'; end if;
  reset role;
  update order_items set delivery_stage = 'cargo', china_departed_at = '2027-01-03' where order_id = _o;
  set local role service_role;
  select step into _step from bot_take_buyer_steps(5);
  if _step <> 3 then raise exception 'FAIL 3c: step % instead of 3', _step; end if;
  reset role;
  raise notice 'ok 3: steps go out once each';

  -- 4. a cancel is told once, then the order is left alone
  update orders set status = 'cancelled' where id = _o;
  set local role service_role;
  select step into _step from bot_take_buyer_steps(5);
  if _step <> -1 then raise exception 'FAIL 4a: step %', _step; end if;
  select count(*) into n from bot_take_buyer_steps(5);
  if n <> 0 then raise exception 'FAIL 4b: cancel sent twice'; end if;
  reset role;
  raise notice 'ok 4: cancel told once';
end $$;
select 'ALL BUYER TELEGRAM TESTS PASSED' as result;
