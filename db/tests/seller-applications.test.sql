-- Local test for db/seller-applications.sql on a plain Postgres 16.
-- Run: psql -v ON_ERROR_STOP=1 -f db/tests/seller-applications.test.sql   (in an empty database)
\set ON_ERROR_STOP 1
\set QUIET 1

-- Minimal Supabase stubs: roles, auth.uid(), app_role, user_roles, has_role, touch_updated_at.
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
do $$ begin create type public.app_role as enum ('admin','user'); exception when duplicate_object then null; end $$;
create table if not exists public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid not null, role public.app_role not null, unique(user_id, role));
create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
grant execute on function public.has_role(uuid, public.app_role) to anon, authenticated;
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path=public as $$
begin new.updated_at = now(); return new; end $$;

\ir ../seller-applications.sql
\ir ../seller-applications.sql

create or replace function pg_temp.ok(_cond boolean, _msg text) returns void language plpgsql as $$
begin if not coalesce(_cond,false) then raise exception 'FAIL: %', _msg; end if; raise notice 'ok: %', _msg; end $$;
create or replace function pg_temp.fails(_sql text, _err text) returns void language plpgsql as $$
begin
  begin execute _sql; exception when others then
    if sqlerrm like '%' || _err || '%' then raise notice 'ok: refused with %', _err; return; end if;
    raise exception 'FAIL: expected %, got %', _err, sqlerrm;
  end;
  raise exception 'FAIL: expected %, but it went through', _err;
end $$;
grant execute on function pg_temp.ok(boolean,text), pg_temp.fails(text,text) to anon, authenticated;

insert into auth.users values ('00000000-0000-0000-0000-0000000000a1','admin@test'), ('00000000-0000-0000-0000-0000000000b1','buyer@test');
insert into user_roles(user_id, role) values ('00000000-0000-0000-0000-0000000000a1','admin');

-- A visitor from Instagram, not signed in.
set role anon;
select public.submit_seller_application('  Selfie Store ', 'Dilnoza', '90 123 45 67', 'https://www.instagram.com/Selfie.Store/?igsh=abc', '@selfie_tg', array['women','shoes'], '20-100', 'Хотим попробовать', 'uz');
select pg_temp.fails($q$ select * from public.seller_applications $q$, 'permission denied');
select pg_temp.fails($q$ insert into public.seller_applications(shop_name,contact_name,phone) values ('xx','yy','+998901234567') $q$, 'permission denied');
select pg_temp.fails($q$ select public.submit_seller_application('A','Dilnoza','901234567','shop',null,null,null,null,'ru') $q$, 'invalid_shop_name');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','D','901234567','shop',null,null,null,null,'ru') $q$, 'invalid_contact_name');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','Dilnoza','12345','shop',null,null,null,null,'ru') $q$, 'invalid_phone');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','Dilnoza','901234567','',null,null,null,null,'ru') $q$, 'invalid_instagram');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','Dilnoza','901234567','bad name!',null,null,null,null,'ru') $q$, 'invalid_instagram');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','Dilnoza','901234567','shop','x y',null,null,null,'ru') $q$, 'invalid_telegram');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','Dilnoza','901234567','shop',null,null,'many',null,'ru') $q$, 'invalid_items_range');
select pg_temp.fails($q$ select public.submit_seller_application('Shop','Dilnoza','901234567','shop',null,null,null,repeat('a',501),'ru') $q$, 'invalid_comment');
reset role;

select pg_temp.ok((select count(*) from seller_applications) = 1, 'one application saved');
select pg_temp.ok((select phone from seller_applications) = '+998901234567', 'phone stored as +998901234567');
select pg_temp.ok((select instagram from seller_applications) = 'selfie.store', 'Instagram link becomes the handle');
select pg_temp.ok((select telegram from seller_applications) = 'selfie_tg', 'Telegram @ is dropped');
select pg_temp.ok((select shop_name from seller_applications) = 'Selfie Store', 'shop name trimmed');
select pg_temp.ok((select status from seller_applications) = 'new', 'starts as new');

-- A double tap within 10 minutes keeps one row.
set role anon;
select pg_temp.ok((public.submit_seller_application('Selfie Store','Dilnoza','+998 90 123-45-67','selfie.store',null,null,null,null,'uz')->>'ok')::boolean, 'double tap answers ok');
reset role;
select pg_temp.ok((select count(*) from seller_applications) = 1, 'double tap adds no row');

-- The same phone: at most 3 in a day.
update seller_applications set created_at = now() - interval '1 hour';
set role anon;
select public.submit_seller_application('Selfie Store','Dilnoza','998901234567','selfie.store',null,null,null,null,'uz');
reset role;
update seller_applications set created_at = now() - interval '1 hour';
set role anon;
select public.submit_seller_application('Selfie Store','Dilnoza','998901234567','selfie.store',null,null,null,null,'uz');
reset role;
update seller_applications set created_at = now() - interval '2 hours';
set role anon;
select pg_temp.fails($q$ select public.submit_seller_application('Selfie Store','Dilnoza','998901234567','selfie.store',null,null,null,null,'uz') $q$, 'too_many');
reset role;
select pg_temp.ok((select count(*) from seller_applications) = 3, 'three from one phone in a day');

-- The whole site: at most 60 in an hour.
insert into seller_applications(shop_name,contact_name,phone,instagram)
  select 'Shop '||g, 'Name', '+99890000'||lpad(g::text,4,'0'), 'shop'||g from generate_series(1,60) g;
set role anon;
select pg_temp.fails($q$ select public.submit_seller_application('Another','Aziz','+998911112233','another',null,null,null,null,'ru') $q$, 'busy');
reset role;

-- A signed-in shopper sees nothing; the admin sees and updates.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',false);
set role authenticated;
select pg_temp.ok((select count(*) from public.seller_applications) = 0, 'shopper sees no applications');
update public.seller_applications set status = 'accepted';
reset role;
select pg_temp.ok((select count(*) from seller_applications where status = 'accepted') = 0, 'shopper cannot change status');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
set role authenticated;
select pg_temp.ok((select count(*) from public.seller_applications) = 63, 'admin sees all applications');
update public.seller_applications set status = 'contacted', admin_note = 'Позвонили' where instagram = 'selfie.store';
select pg_temp.ok((select count(*) from public.seller_applications where status = 'contacted') = 3, 'admin sets status');
select pg_temp.fails($q$ update public.seller_applications set status = 'weird' $q$, 'check constraint');
reset role;

\ir ../seller-applications-rollback.sql
select pg_temp.ok(to_regclass('public.seller_applications') is null, 'rollback removes the table');
\echo 'all seller application checks passed'
