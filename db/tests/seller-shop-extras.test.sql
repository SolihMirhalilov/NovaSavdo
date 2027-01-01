-- Local test for db/seller-shop-extras.sql; runs after db/tests/seller-open-shop.test.sql.
-- Last line: ALL SHOP EXTRAS TESTS PASSED
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.ok(_cond boolean, _msg text) returns void language plpgsql as $$
begin if not coalesce(_cond,false) then raise exception 'FAIL: %', _msg; end if; raise notice 'ok: %', _msg; end $$;
create or replace function pg_temp.as_user(_uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(_uid::text,''), false); end $$;
create or replace function pg_temp.fails(_sql text, _msg text) returns void language plpgsql as $$
begin
  begin execute _sql; exception when others then raise notice 'ok: % (%)', _msg, sqlerrm; return; end;
  raise exception 'FAIL: %', _msg;
end $$;

-- the bot tables come from db/seller-tools.sql on the live database
create table if not exists public.seller_telegram (seller_id uuid primary key references sellers(id) on delete cascade,
  chat_id bigint not null, linked_at timestamptz default now(), last_report_on date);
update store_settings set store_name = 'Nova Savdo' where id = 1;

\ir ../seller-shop-extras.sql
\ir ../seller-shop-extras.sql

select pg_temp.ok((select store_name from store_settings where id=1) = 'Nuqta', 'footer name is Nuqta');
select pg_temp.ok((select count(*) from sellers where admin_notified_at is null) = 0, 'existing shops need no alert');
select pg_temp.ok((select count(*) from public.bot_take_new_shops(20)) = 0, 'no alert for existing shops');

-- a new shop: one alert for the admin chat, with the owner's email
insert into auth.users(id,email) values ('c0ffee00-0000-0000-0000-0000000000e1','new@shop.test');
select pg_temp.as_user('c0ffee00-0000-0000-0000-0000000000e1'); set role authenticated;
select public.open_my_shop('Yangi Moda','Dilnoza','90 222 33 44','yangi.moda',null);
reset role;
select pg_temp.ok((select email from public.bot_take_new_shops(20) where name='Yangi Moda') = 'new@shop.test', 'admin alert for the new shop with email');
select pg_temp.ok((select count(*) from public.bot_take_new_shops(20)) = 0, 'the alert is sent once');

-- readiness: the member and the admin see it, another person does not
select pg_temp.as_user('c0ffee00-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.ok((select has_logo = false and products = 0 and has_phone from public.shop_readiness(array[(select id from sellers where name='Yangi Moda')])), 'member sees readiness of an empty shop');
reset role;
insert into products(slug,sku,name_ru,category_id,price,seller_id,is_active)
select 'ym-dress','YM-1','Платье',(select id from categories limit 1),200000,(select id from sellers where name='Yangi Moda'),true;
insert into product_images(product_id,url,sort_order) select id,'https://x/y.jpg',0 from products where slug='ym-dress';
insert into inventory(product_id,quantity) select id,2 from products where slug='ym-dress';
update sellers set logo='https://x/logo.png', description='Ayollar kiyimi, tez yetkazib beramiz.' where name='Yangi Moda';
select pg_temp.as_user('c0ffee00-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.ok((select products=1 and with_photo=1 and in_stock=1 and has_logo and has_description and not telegram_linked from public.shop_readiness(array[(select id from sellers where name='Yangi Moda')])), 'readiness counts products, photos, stock, logo, description');
reset role;
select pg_temp.as_user('c0ffee00-0000-0000-0000-000000000002'); set role authenticated;
select pg_temp.ok((select count(*) from public.shop_readiness(array[(select id from sellers where slug='gul-moda')])) = 0, 'another person sees no readiness');
reset role;
select pg_temp.as_user(null); set role anon;
select pg_temp.fails($$select * from public.shop_readiness(array[]::uuid[])$$, 'guest cannot call readiness');
select pg_temp.fails($$select * from public.bot_take_new_shops(5)$$, 'guest cannot take bot alerts');
reset role;

-- publish and hide: the shop's chat gets each change once, hidden with the reason
insert into seller_telegram(seller_id, chat_id) select id, -100123 from sellers where name='Yangi Moda';
select pg_temp.as_user((select user_id from user_roles where role='admin' limit 1)); set role authenticated;
select public.admin_set_seller_status((select id from sellers where name='Yangi Moda'), 'active');
reset role;
select pg_temp.ok((select status='active' and chat_id=-100123 and note is null from public.bot_take_shop_status(20) where name='Yangi Moda'), 'seller chat hears about publishing');
select pg_temp.ok((select count(*) from public.bot_take_shop_status(20)) = 0, 'publish alert sent once');
select pg_temp.as_user((select user_id from user_roles where role='admin' limit 1)); set role authenticated;
select public.admin_set_seller_status((select id from sellers where name='Yangi Moda'), 'paused', '  Фото товаров размытые  ');
reset role;
select pg_temp.ok((select status_note from sellers where name='Yangi Moda') = 'Фото товаров размытые', 'reason kept, trimmed');
select pg_temp.ok((select note from public.bot_take_shop_status(20) where name='Yangi Moda') = 'Фото товаров размытые', 'seller chat hears the reason');
select pg_temp.as_user((select user_id from user_roles where role='admin' limit 1)); set role authenticated;
select public.admin_set_seller_status((select id from sellers where name='Yangi Moda'), 'active');
reset role;
select pg_temp.ok((select status_note from sellers where name='Yangi Moda') is null, 'reason cleared on publish');
-- the member reads the reason on their own hidden shop; guests never see hidden shops
select pg_temp.as_user((select user_id from user_roles where role='admin' limit 1)); set role authenticated;
select public.admin_set_seller_status((select id from sellers where name='Yangi Moda'), 'paused', 'Нет описания');
reset role;
select pg_temp.as_user('c0ffee00-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.ok((select status_note from sellers where name='Yangi Moda') = 'Нет описания', 'member reads the reason');
select pg_temp.fails($$select public.admin_set_seller_status((select id from sellers where name='Yangi Moda'), 'active')$$, 'seller cannot publish');
reset role;
select pg_temp.as_user(null); set role anon;
select pg_temp.ok((select count(*) from sellers where name='Yangi Moda') = 0, 'guest does not see the hidden shop');
reset role;

-- rollback and apply again
\ir ../seller-shop-extras-rollback.sql
\ir ../seller-shop-extras.sql
select 'ALL SHOP EXTRAS TESTS PASSED';
