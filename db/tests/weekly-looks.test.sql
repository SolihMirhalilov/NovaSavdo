-- Checks for db/weekly-looks.sql on a throwaway Postgres 16 (run after db/tests/supabase-stubs.sql,
-- db/schema.sql and db/weekly-looks.sql). The last line printed should be ALL WEEKLY LOOKS TESTS PASSED.
do $$
declare _admin uuid := gen_random_uuid(); _user uuid := gen_random_uuid(); n int;
begin
  insert into auth.users(id, email) values (_admin, 'admin@test'), (_user, 'user@test');
  insert into user_roles(user_id, role) values (_admin, 'admin') on conflict do nothing;
  insert into weekly_looks(title_ru, items, sort_order, is_active) values
    ('Видно', '[{"productId":"00000000-0000-0000-0000-000000000001"}]', 1, true),
    ('Скрыто', '[]', 2, false);

  -- 1) A visitor sees only active looks.
  set local role anon;
  select count(*) into n from weekly_looks;
  if n <> 1 then raise exception 'FAIL 1: anon sees % looks', n; end if;
  reset role;
  raise notice 'ok 1: visitors see active looks only';

  -- 2) A signed-in buyer cannot write.
  perform set_config('request.jwt.claim.sub', _user::text, true);
  set local role authenticated;
  begin
    insert into weekly_looks(title_ru) values ('Взлом');
    raise exception 'FAIL 2: buyer inserted a look';
  exception when insufficient_privilege then null;
  end;
  update weekly_looks set title_ru = 'Взлом';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL 2: buyer updated % looks', n; end if;
  reset role;
  raise notice 'ok 2: buyers cannot write';

  -- 3) The admin sees and edits everything.
  perform set_config('request.jwt.claim.sub', _admin::text, true);
  set local role authenticated;
  select count(*) into n from weekly_looks;
  if n <> 2 then raise exception 'FAIL 3: admin sees % looks', n; end if;
  update weekly_looks set is_active = true where title_ru = 'Скрыто';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL 3: admin could not update'; end if;
  reset role;
  raise notice 'ok 3: admin reads and writes';

  -- 4) Bad data is refused.
  begin
    insert into weekly_looks(title_ru, items) values ('Не массив', '{"a":1}');
    raise exception 'FAIL 4: object saved as items';
  exception when check_violation then null;
  end;
  begin
    insert into weekly_looks(title_ru) values ('   ');
    raise exception 'FAIL 4: empty title saved';
  exception when check_violation then null;
  end;
  raise notice 'ok 4: bad items and empty titles refused';
end $$;
select 'ALL WEEKLY LOOKS TESTS PASSED' as result;
