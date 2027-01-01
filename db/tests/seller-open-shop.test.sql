-- Local test for db/seller-open-shop.sql; runs after db/tests/seller-signup.test.sql.
-- Last line: ALL OPEN SHOP TESTS PASSED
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

\ir ../seller-open-shop.sql
\ir ../seller-open-shop.sql

select pg_temp.ok((select count(*) from sellers where status <> 'draft' and published_at is null) = 0, 'existing shops count as published');

insert into auth.users(id,email) values ('c0ffee00-0000-0000-0000-000000000001','draft@shop.test'),
  ('c0ffee00-0000-0000-0000-000000000002','buyer@shop.test'),
  ('c0ffee00-0000-0000-0000-000000000003','old@shop.test');

-- a guest cannot open a shop
select pg_temp.as_user(null); set role anon;
select pg_temp.fails($$select public.open_my_shop('Gul Moda','Gulnora','901112233','gul.moda',null)$$, 'guest cannot open a shop');
reset role;

-- a signed-in person opens a shop at once
select pg_temp.as_user('c0ffee00-0000-0000-0000-000000000001'); set role authenticated;
select pg_temp.fails($$select public.open_my_shop('Gul Moda','Gulnora','901112233',null,null)$$, 'needs Instagram or Telegram');
select pg_temp.fails($$select public.open_my_shop('G','Gulnora','901112233','gul.moda',null)$$, 'shop name too short');
select pg_temp.fails($$select public.open_my_shop('Gul Moda','Gulnora','12','gul.moda',null)$$, 'bad phone');
select public.open_my_shop('Gul Moda','Gulnora','90 111 22 33','https://instagram.com/Gul.Moda/','@gul_tg');
select pg_temp.ok((select count(*) from sellers where name='Gul Moda')=1, 'member sees own draft shop');
select pg_temp.ok((select status from sellers where name='Gul Moda')='draft', 'new shop is a draft');
select pg_temp.ok((select slug from sellers where name='Gul Moda')='gul-moda', 'slug from the name');
select pg_temp.ok((select phone from sellers where name='Gul Moda')='+998901112233', 'phone normalised');
select pg_temp.ok((select instagram from sellers where name='Gul Moda')='gul.moda', 'instagram normalised');
select pg_temp.ok((select telegram from sellers where name='Gul Moda')='@gul_tg', 'telegram kept with @');
select pg_temp.ok((select contact_name from sellers where name='Gul Moda')='Gulnora', 'contact name kept');
select pg_temp.ok((select published_at from sellers where name='Gul Moda') is null, 'not published yet');
select pg_temp.fails($$select public.open_my_shop('Gul Moda 2','Gulnora','901112233','gul.moda',null)$$, 'one shop per account');
-- the seller fills the shop without waiting
select public.seller_update_shop((select id from sellers where name='Gul Moda'), 'Gul Moda', null, null, '+998901112233', '@gul_tg', 'gul.moda', null, 'Ayollar kiyimi');
select pg_temp.ok((select description from sellers where name='Gul Moda')='Ayollar kiyimi', 'seller edits the draft shop profile');
insert into products(slug,sku,name_ru,category_id,price,seller_id,is_active)
  select 'gul-dress','GULM-1','Платье',c.id,300000,s.id,true from categories c, sellers s where c.slug='erk' and s.name='Gul Moda';
select pg_temp.ok((select count(*) from products where slug='gul-dress')=1, 'seller adds a product to the draft shop');
-- and cannot publish it
update sellers set status='active' where name='Gul Moda';
select pg_temp.fails($$select public.admin_set_seller_status((select id from sellers where name='Gul Moda'),'active')$$, 'seller cannot publish own shop');
reset role;
select pg_temp.ok((select status from sellers where name='Gul Moda')='draft', 'still a draft after the seller tried');

-- buyers see nothing of it
select pg_temp.as_user(null); set role anon;
select pg_temp.ok((select count(*) from sellers where name='Gul Moda')=0, 'guest does not see the draft shop');
select pg_temp.ok((select count(*) from products where slug='gul-dress')=0, 'guest does not see its product');
reset role;
select pg_temp.as_user('c0ffee00-0000-0000-0000-000000000002'); set role authenticated;
select pg_temp.ok((select count(*) from products where slug='gul-dress')=0, 'another account does not see its product');
reset role;

-- its items can't be ordered
insert into orders(id, customer_name, phone, total) values ('00000000-0000-0000-0000-00000000aa01','Test','+998901234567',300000);
select pg_temp.as_user('c0ffee00-0000-0000-0000-000000000002');
select pg_temp.fails($$insert into order_items(order_id, product_id, name, price, quantity) select '00000000-0000-0000-0000-00000000aa01', id, 'Платье', 300000, 1 from products where slug='gul-dress'$$, 'a hidden shop item cannot be ordered');

-- the admin publishes
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select pg_temp.ok((select count(*) from sellers where name='Gul Moda' and status='draft')=1, 'admin sees the draft shop');
select pg_temp.fails($$select public.admin_set_seller_status((select id from sellers where name='Gul Moda'),'open')$$, 'unknown status refused');
select public.admin_set_seller_status((select id from sellers where name='Gul Moda'),'active');
select pg_temp.ok((select status from sellers where name='Gul Moda')='active', 'published');
select pg_temp.ok((select published_at from sellers where name='Gul Moda') is not null, 'publish time kept');
reset role;
select pg_temp.as_user(null); set role anon;
select pg_temp.ok((select count(*) from products where slug='gul-dress')=1, 'guest sees the product once published');
reset role;
select pg_temp.as_user('c0ffee00-0000-0000-0000-000000000002');
insert into order_items(order_id, product_id, name, price, quantity) select '00000000-0000-0000-0000-00000000aa01', id, 'Платье', 300000, 1 from products where slug='gul-dress';
select pg_temp.ok((select count(*) from order_items where order_id='00000000-0000-0000-0000-00000000aa01')=1, 'published shop item can be ordered');
-- hiding again keeps the first publish time
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_set_seller_status((select id from sellers where name='Gul Moda'),'paused');
reset role;
select pg_temp.ok((select status from sellers where name='Gul Moda')='paused', 'admin hides the shop again');
select pg_temp.as_user(null); set role anon;
select pg_temp.ok((select count(*) from products where slug='gul-dress')=0, 'hidden again for buyers');
reset role;

-- an old open application is closed by the shop its author opens
insert into seller_applications(shop_name, contact_name, phone, instagram, user_id, status)
  values ('Old Shop', 'Olim', '+998907776655', 'old.shop', 'c0ffee00-0000-0000-0000-000000000003', 'new');
select pg_temp.as_user('c0ffee00-0000-0000-0000-000000000003'); set role authenticated;
select public.open_my_shop('Old Shop','Olim','907776655','old.shop',null);
reset role;
select pg_temp.ok((select status from seller_applications where user_id='c0ffee00-0000-0000-0000-000000000003')='accepted', 'old application marked accepted');
select pg_temp.ok((select seller_id from seller_applications where user_id='c0ffee00-0000-0000-0000-000000000003') = (select id from sellers where name='Old Shop'), 'and tied to the new shop');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select pg_temp.ok(public.admin_approve_seller_application((select id from seller_applications where user_id='c0ffee00-0000-0000-0000-000000000003'))
  = (select id from sellers where name='Old Shop'), 'approving an answered application returns the shop it opened');
reset role;
select pg_temp.ok((select count(*) from sellers where name='Old Shop')=1, 'still one shop');

-- approval from an application still publishes at once
insert into seller_applications(shop_name, contact_name, phone, instagram, status)
  values ('Гулнора Стиль', 'Гулнора', '+998905554433', 'gulnora.style', 'new');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_approve_seller_application((select id from seller_applications where shop_name='Гулнора Стиль'));
reset role;
select pg_temp.ok((select status from sellers where name='Гулнора Стиль')='active', 'approved application makes an active shop');
select pg_temp.ok((select slug from sellers where name='Гулнора Стиль')='gulnora-stil', 'cyrillic name transliterated');

\echo ALL OPEN SHOP TESTS PASSED
