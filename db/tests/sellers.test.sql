-- Local test for db/sellers.sql on a plain Postgres with Supabase stubs (see db/tests/README.md).
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.ok(_cond boolean, _msg text) returns void language plpgsql as $$
begin if not coalesce(_cond,false) then raise exception 'FAIL: %', _msg; end if; raise notice 'ok: %', _msg; end $$;
create or replace function pg_temp.as_user(_uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(_uid::text,''), false); end $$;

-- accounts
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-0000000000a1','admin@test'),
 ('00000000-0000-0000-0000-0000000000b1','xway@test'),
 ('00000000-0000-0000-0000-0000000000c1','emeralds@test'),
 ('00000000-0000-0000-0000-0000000000d1','buyer@test');
insert into user_roles(user_id, role) values ('00000000-0000-0000-0000-0000000000a1','admin') on conflict do nothing;
insert into categories(slug,name_uz,name_ru,name_en) values ('erk','Erk','Муж','Men');
-- an old product and an old order from before sellers existed would already be backfilled; add new ones
insert into products(slug,sku,name_ru,category_id,price) select 'coat','ERK-1','Пальто',id,400000 from categories where slug='erk';
insert into products(slug,sku,name_ru,category_id,price,seller_id) select 'pants','EM-ERK-1','Брюки',c.id,200000,s.id from categories c, sellers s where c.slug='erk' and s.slug='emeralds';
insert into inventory(product_id,quantity) select id,10 from products on conflict (product_id) do update set quantity=10;
insert into quantity_discount_tiers(minimum_quantity,discount_percentage) values (3,5) on conflict do nothing;
select pg_temp.ok((select s.slug from products p join sellers s on s.id=p.seller_id where p.slug='coat')='xway', 'product without seller goes to default XWAY');

-- admin links accounts by e-mail
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_add_seller_member((select id from sellers where slug='xway'),'XWAY@test');
select public.admin_add_seller_member((select id from sellers where slug='emeralds'),'emeralds@test');
select pg_temp.ok((select count(*) from public.admin_seller_members((select id from sellers where slug='emeralds')))=1, 'admin sees EMERALDS account');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
do $$ begin perform public.admin_add_seller_member((select id from sellers where slug='xway'),'emeralds@test'); raise exception 'FAIL: seller linked itself';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: seller cannot add members (%)', sqlerrm; end $$;
reset role;

-- buyer places one order with both shops: 3 items -> 5% quantity discount
select pg_temp.as_user(null); set role anon;
select public.place_order('Ali Valiyev','+998901234567','Tashkent',null,
  jsonb_build_array(
    jsonb_build_object('productId',(select id from products where slug='coat'),'quantity',2),
    jsonb_build_object('productId',(select id from products where slug='pants'),'quantity',1))) as r \gset
reset role;
select pg_temp.ok((select count(*) from seller_orders)=2, 'order split into 2 shop parts');
select pg_temp.ok((select total from seller_orders so join sellers s on s.id=so.seller_id where s.slug='xway')=760000, 'XWAY part 2x400000 -5% = 760000');
select pg_temp.ok((select total from seller_orders so join sellers s on s.id=so.seller_id where s.slug='emeralds')=190000, 'EMERALDS part 200000 -5% = 190000');
select pg_temp.ok((select sum(total) from seller_orders)=(select total from orders), 'parts add up to the order total');
select pg_temp.ok((select sum(discount) from seller_orders)=50000, 'discount shares 40000 + 10000');

-- EMERALDS account: only its own things
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.ok((select count(*) from seller_orders)=1, 'seller sees only its own part');
select pg_temp.ok((select count(*) from order_items)=1, 'seller sees only its own order lines');
select pg_temp.ok((select count(*) from orders)=1, 'seller sees the order with buyer contact');
with u as (update products set price=1 where slug='coat' returning 1) select pg_temp.ok((select count(*) from u)=0, 'seller cannot edit another shop product');
with u as (update products set price=210000 where slug='pants' returning 1) select pg_temp.ok((select count(*) from u)=1, 'seller edits own product');
select public.seller_set_stock((select id from products where slug='pants'), 7);
select pg_temp.ok((select quantity from inventory i join products p on p.id=i.product_id where p.slug='pants')=7, 'seller sets own stock');
do $$ begin perform public.seller_set_stock((select id from products where slug='coat'), 1); raise exception 'FAIL: stock of other shop';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: cannot set other shop stock'; end $$;
do $$ begin insert into products(slug,sku,name_ru,category_id,price,seller_id) select 'x','XW-1','X',(select id from categories limit 1),1,(select id from sellers where slug='xway'); raise exception 'FAIL: inserted for other shop';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: cannot add product to another shop'; end $$;
insert into products(slug,sku,name_ru,category_id,price,seller_id) select 'shirt','EM-ERK-2','Рубашка',(select id from categories limit 1),150000,(select id from sellers where slug='emeralds');
insert into inventory(product_id,quantity) select id,5 from products where slug='shirt' on conflict (product_id) do update set quantity=5;
insert into product_images(product_id,url) select id,'https://x/y.jpg' from products where slug='shirt';
select pg_temp.ok(true, 'seller adds own product, stock and photo');
do $$ begin update products set seller_id=(select id from sellers where slug='xway') where slug='shirt'; raise exception 'FAIL: moved product';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: seller cannot move product to another shop'; end $$;
select public.seller_set_part_status((select id from seller_orders), 'handed_over', 'Привезли на склад');
do $$ begin perform public.seller_set_part_status((select so.id from seller_orders so), 'cancelled'); raise exception 'FAIL: seller cancelled';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: seller cannot cancel a part'; end $$;
insert into storage.objects(bucket_id,name) select 'media','seller/'||id||'/a.jpg' from sellers where slug='emeralds';
do $$ begin insert into storage.objects(bucket_id,name) select 'media','seller/'||id||'/a.jpg' from sellers where slug='xway'; raise exception 'FAIL: wrote to other folder';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: seller uploads only into own folder'; end $$;
select public.seller_update_profile((select id from sellers where slug='emeralds'),'EMERALDS','', '+998900000000','@emeralds');
reset role;
select pg_temp.ok((select so.status from seller_orders so join sellers s on s.id=so.seller_id where s.slug='emeralds')='handed_over', 'part status saved');

-- XWAY account cannot touch the EMERALDS part
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
do $$ begin perform public.seller_set_part_status((select so.id from seller_orders so join sellers s on s.id=so.seller_id where s.slug='emeralds'), 'rejected'); raise exception 'FAIL: other part';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: other shop part is invisible'; end $$;
reset role;

-- admin pauses EMERALDS -> its products leave the shop
update sellers set status='paused' where slug='emeralds';
select pg_temp.as_user(null); set role anon;
select pg_temp.ok((select count(*) from products where slug in ('coat','pants','shirt'))=1, 'paused shop products hidden from buyers');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select pg_temp.ok((select count(*) from products where slug in ('coat','pants','shirt'))=3, 'admin still sees all products');
select public.admin_move_products(array[(select id from products where slug='shirt')], (select id from sellers where slug='xway'));
reset role;
update sellers set status='active' where slug='emeralds';
select pg_temp.ok((select s.slug from products p join sellers s on s.id=p.seller_id where p.slug='shirt')='xway', 'admin moves product between shops');

-- whole order cancelled -> parts cancelled; reopened -> back to new
update orders set status='cancelled';
select pg_temp.ok((select bool_and(status='cancelled') from seller_orders), 'cancel order cancels parts');
update orders set status='new';
select pg_temp.ok((select bool_and(status='new') from seller_orders), 'reopen order reopens parts');

-- bot / service key: product without seller still works
set role service_role;
insert into products(slug,sku,name_ru,category_id,price) select 'bot','ERK-99','Бот',(select id from categories limit 1),1000;
reset role;
select pg_temp.ok((select s.slug from products p join sellers s on s.id=p.seller_id where p.slug='bot')='xway', 'bot product goes to XWAY');

-- own shops pay no commission
select pg_temp.ok((select bool_and(commission=0 and payout=total) from seller_orders), 'own shops: no commission, payout = total');
select pg_temp.ok((select bool_and(order_number is not null) from seller_orders), 'parts carry the order number');

-- an outside shop: 15% commission, no buyer contact
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000e1','ext@test');
insert into sellers(name,slug,sku_prefix,commission_percent) values ('Ext Shop','ext','EX',15);
insert into seller_members(seller_id,user_id) select id,'00000000-0000-0000-0000-0000000000e1' from sellers where slug='ext';
insert into products(slug,sku,name_ru,category_id,price,seller_id) select 'ext-bag','EX-0001','Сумка',(select id from categories limit 1),100000,id from sellers where slug='ext';
insert into inventory(product_id,quantity) select id,5 from products where slug='ext-bag' on conflict (product_id) do update set quantity=5;
select pg_temp.as_user(null); set role anon;
select public.place_order('Bobur Karimov','+998901111111','Tashkent',null,
  jsonb_build_array(jsonb_build_object('productId',(select id from products where slug='ext-bag'),'quantity',1))) as r2 \gset
reset role;
select pg_temp.ok((select so.commission_percent=15 and so.commission=15000 and so.payout=85000 from seller_orders so join sellers s on s.id=so.seller_id where s.slug='ext'), 'outside shop part: 15% = 15000, payout 85000');
select pg_temp.ok((select so.order_number = o.number from seller_orders so join orders o on o.id=so.order_id join sellers s on s.id=so.seller_id where s.slug='ext'), 'outside shop part has the order number');

-- the rate is fixed on the part: changing the shop's rate later does not touch it
update sellers set commission_percent = 20 where slug='ext';
update order_items set quantity = quantity where seller_id = (select id from sellers where slug='ext');
select pg_temp.ok((select commission from seller_orders so join sellers s on s.id=so.seller_id where s.slug='ext')=15000, 'rate change does not rewrite old parts');
update sellers set commission_percent = 15, commission_free_until = current_date where slug='ext';
select pg_temp.as_user(null); set role anon;
select public.place_order('Bobur Karimov','+998901111111','Tashkent',null,
  jsonb_build_array(jsonb_build_object('productId',(select id from products where slug='ext-bag'),'quantity',1))) as r3 \gset
reset role;
select pg_temp.ok((select count(*) from seller_orders so join sellers s on s.id=so.seller_id where s.slug='ext' and so.commission=0)=1, 'free period: no commission');
update orders set status='cancelled' where id = (select so.order_id from seller_orders so join sellers s on s.id=so.seller_id where s.slug='ext' and so.commission=0);
update sellers set commission_free_until = null where slug='ext';

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.ok((select count(*) from orders)=0, 'outside shop does not see buyer name, phone or address');
select pg_temp.ok((select count(*) from seller_orders)=2 and (select count(*) from order_items)=2, 'outside shop sees only its own parts and lines');
with u as (update seller_orders set commission=0 returning 1) select pg_temp.ok((select count(*) from u)=0, 'seller cannot change commission');
reset role;

-- payouts and balances
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
insert into seller_payouts(seller_id, amount, note) select id, 50000, 'Наличными' from sellers where slug='ext';
select pg_temp.ok((select pending_payout from seller_balances() where seller_name='Ext Shop')=85000, 'open order: payout on the way');
select pg_temp.ok((select count(*) from seller_balances())=3, 'admin sees every shop balance');
reset role;
update orders set status='delivered' where id = (select so.order_id from seller_orders so join sellers s on s.id=so.seller_id where s.slug='ext' and so.status<>'cancelled');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.ok((select count(*) from seller_balances())=1, 'seller sees only its own balance');
select pg_temp.ok((select earned_total=100000 and earned_commission=15000 and earned_payout=85000 and paid=50000 and due=35000 from seller_balances()), 'delivered: earned 85000, paid 50000, due 35000');
select pg_temp.ok((select count(*) from seller_payouts)=1, 'seller sees own payouts');
do $$ begin insert into seller_payouts(seller_id, amount) select id, 1 from sellers where slug='ext'; raise exception 'FAIL: seller wrote a payout';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: seller cannot record payouts'; end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.ok((select count(*) from seller_payouts)=0, 'other shop payouts are invisible');
reset role;
select pg_temp.as_user(null); set role anon;
do $$ begin perform public.seller_balances(); raise exception 'FAIL: guest read balances';
exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok: guests cannot read balances'; end $$;
reset role;
\echo ALL SELLER TESTS PASSED
