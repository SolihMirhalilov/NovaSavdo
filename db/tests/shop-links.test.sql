-- Checks for db/shop-links.sql (after db/tests/supabase-stubs.sql, db/schema.sql, db/hardening.sql,
-- db/quantity-discount.sql, db/order-cancel.sql, db/sellers.sql, db/shop-links.sql).
-- Last line: ALL SHOP LINK TESTS PASSED.
do $$
declare _admin uuid := gen_random_uuid(); _owner uuid := gen_random_uuid(); _other uuid := gen_random_uuid();
  _xway uuid; _em uuid; n bigint; p bigint; r bigint;
begin
  select id into _xway from sellers where slug = 'xway';
  select id into _em from sellers where slug = 'emeralds';
  if _xway is null or _em is null then raise exception 'FAIL 0: starting sellers missing'; end if;
  insert into auth.users(id, email) values (_admin, 'a@t'), (_owner, 'o@t'), (_other, 'x@t');
  insert into user_roles(user_id, role) values (_admin, 'admin') on conflict do nothing;
  insert into seller_members(seller_id, user_id) values (_xway, _owner);

  -- 1) A visitor counts visits through the function only.
  set local role anon;
  perform log_seller_visit('xway', 'page');
  perform log_seller_visit(' XWAY ', 'page');
  perform log_seller_visit('xway', 'ref');
  perform log_seller_visit('nope', 'page');
  perform log_seller_visit('xway', 'hack');
  begin
    insert into seller_link_daily(seller_id, source, visits) values (_xway, 'page', 1000000);
    raise exception 'FAIL 1: anon wrote the counter';
  exception when insufficient_privilege then null;
  end;
  reset role;
  select visits into n from seller_link_daily where seller_id = _xway and source = 'page';
  if n <> 2 then raise exception 'FAIL 1: page visits %', n; end if;
  raise notice 'ok 1: visits counted, bad slugs and sources ignored, no direct writes';

  -- 2) A paused shop is not counted.
  update sellers set status = 'paused' where id = _em;
  perform log_seller_visit('emeralds', 'page');
  if exists (select 1 from seller_link_daily where seller_id = _em) then raise exception 'FAIL 2: paused shop counted'; end if;
  raise notice 'ok 2: paused shop not counted';

  -- 3) The shop owner sees only its own counts; another account sees none; the admin sees all.
  insert into seller_link_daily(seller_id, day, source, visits) values (_em, current_date - 1, 'page', 5);
  perform set_config('request.jwt.claim.sub', _owner::text, true);
  set local role authenticated;
  select count(*) into n from seller_link_visits(null, null);
  select page_visits, ref_visits into p, r from seller_link_visits(null, null) where seller_id = _xway;
  reset role;
  if n <> 1 or p <> 2 or r <> 1 then raise exception 'FAIL 3: owner sees % rows, % / %', n, p, r; end if;
  perform set_config('request.jwt.claim.sub', _other::text, true);
  set local role authenticated;
  select count(*) into n from seller_link_visits(null, null);
  reset role;
  if n <> 0 then raise exception 'FAIL 3: stranger sees % rows', n; end if;
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  set local role authenticated;
  select count(*) into n from seller_link_visits(current_date - 7, current_date);
  reset role;
  if n <> 2 then raise exception 'FAIL 3: admin sees % rows', n; end if;
  raise notice 'ok 3: owner sees own counts, admin sees all';
end $$;
select 'ALL SHOP LINK TESTS PASSED' as result;
