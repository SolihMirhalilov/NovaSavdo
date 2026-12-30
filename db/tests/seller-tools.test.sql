-- Local test for db/seller-tools.sql; runs after db/tests/sellers.test.sql on the same database.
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

-- EMERALDS: a jacket with sizes and colours, 10 on the shelf
insert into products(slug,sku,name_ru,category_id,price,seller_id,sizes,colors)
select 'jacket','EM-J-1','Куртка',(select id from categories limit 1),300000,(select id from sellers where slug='emeralds'),
       array['M','L'], array['Qora','Oq'];
insert into inventory(product_id,quantity) select id,10 from products where slug='jacket';

-- ===== mini stock =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.ok(public.seller_stock_count((select id from products where slug='jacket'),
  '[{"size":"M","color":"Qora","quantity":3},{"size":"L","color":"Qora","quantity":2},{"size":"M","color":"Oq","quantity":1}]')=6,
  'stocktake by size: total 6');
reset role;
select pg_temp.ok((select quantity from inventory i join products p on p.id=i.product_id where p.slug='jacket')=6, 'product total follows the stocktake');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.ok((select variant_quantity from public.seller_stock_move((select id from products where slug='jacket'),'L','Qora',4,'incoming','Партия'))=6, '«+4» arrival on L black: 6');
select pg_temp.ok((select product_quantity from public.seller_stock_move((select id from products where slug='jacket'),'M','Qora',-1,'sale_instagram'))=9, '«−1» Instagram sale: product total 9');
select pg_temp.fails($$select public.seller_stock_move((select id from products where slug='jacket'),'M','Oq',-2,'write_off')$$, 'cannot go below zero');
select pg_temp.fails($$select public.seller_stock_move((select id from products where slug='jacket'),'M','Qora',3,'sale_shop')$$, 'a sale cannot add stock');
select pg_temp.fails($$select public.seller_stock_move((select id from products where slug='jacket'),'XL','Qora',1,'incoming')$$, 'size the product does not have');
select pg_temp.fails($$select public.seller_stock_move((select id from products where slug='coat'),null,null,1,'incoming')$$, 'other shop product stock');
with u as (update product_variants set stock=100 returning 1) select pg_temp.ok((select count(*) from u)=0, 'direct size edits change nothing');
select pg_temp.ok((select count(*) from seller_stock_moves where product_id=(select id from products where slug='jacket'))=5, 'history: 3 stocktake rows + 2 moves');
select pg_temp.ok((select created_by from seller_stock_moves where reason='incoming')='00000000-0000-0000-0000-0000000000c1', 'history keeps who changed it');
select pg_temp.fails($$select public.seller_set_stock((select id from products where slug='jacket'), 50)$$, 'plain stock box refused once sizes are on record');
select pg_temp.ok(public.seller_set_stock((select id from products where slug='pants'), 4)=4, 'plain stock box still works without sizes');
select public.seller_set_low_stock((select id from sellers where slug='emeralds'), 3);
reset role;
select pg_temp.ok((select low_stock_threshold from sellers where slug='emeralds')=3, 'low stock threshold saved');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select pg_temp.ok((select count(*) from seller_stock_moves)=0, 'XWAY does not see EMERALDS stock history');
reset role;

-- an order takes the ordered size off; cancelling puts it back
select pg_temp.as_user(null); set role anon;
select public.place_order('Vali','+998901112233','Tashkent',null,
  jsonb_build_array(jsonb_build_object('productId',(select id from products where slug='jacket'),'quantity',2,'size','L','color','Qora'))) as r2 \gset
reset role;
select pg_temp.ok((select stock from product_variants v join products p on p.id=v.product_id where p.slug='jacket' and v.size='L' and v.color='Qora')=4, 'order took 2 off L black');
select pg_temp.ok((select quantity from inventory i join products p on p.id=i.product_id where p.slug='jacket')=7, 'product total 9 - 2 = 7');
update orders set status='cancelled' where id=(select so.order_id from seller_orders so join order_items oi on oi.order_id=so.order_id join products p on p.id=oi.product_id where p.slug='jacket' limit 1);
select pg_temp.ok((select stock from product_variants v join products p on p.id=v.product_id where p.slug='jacket' and v.size='L' and v.color='Qora')=6, 'cancel returned L black');
update orders set status='new' where id=(select oi.order_id from order_items oi join products p on p.id=oi.product_id where p.slug='jacket' limit 1);
select pg_temp.ok((select stock from product_variants v join products p on p.id=v.product_id where p.slug='jacket' and v.size='L' and v.color='Qora')=4, 'reopen took it again');

-- ===== «Оплачено» =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.fails($$select public.seller_set_part_paid((select so.id from seller_orders so join order_items oi on oi.order_id=so.order_id join products p on p.id=oi.product_id where p.slug='jacket' limit 1), true, 'bitcoin')$$, 'unknown payment method');
select public.seller_set_part_paid((select so.id from seller_orders so join order_items oi on oi.order_id=so.order_id and oi.seller_id=so.seller_id join products p on p.id=oi.product_id where p.slug='jacket' limit 1), true, 'payme');
reset role;
select pg_temp.ok((select paid_method from seller_orders where paid_at is not null)='payme', 'shop marked its part paid by Payme');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select pg_temp.fails($$select public.seller_set_part_paid((select id from seller_orders where paid_at is not null limit 1), false)$$, 'other shop cannot touch the mark');
reset role;

-- balances: Ext Shop (15%) gets one more delivered order it collected itself
update sellers set commission_free_until = null where slug='ext';
select pg_temp.as_user(null); set role anon;
select public.place_order('Olim','+998905556677','Tashkent',null,
  jsonb_build_array(jsonb_build_object('productId',(select id from products where slug='ext-bag'),'quantity',1))) as r3 \gset
reset role;
select so.id as olim_part from seller_orders so join orders o on o.id=so.order_id where o.customer_name='Olim' \gset
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select public.seller_set_part_paid(:'olim_part', true, 'click');
reset role;
update orders set status='delivered' where customer_name='Olim';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select pg_temp.ok((select collected_by_shop from public.seller_balances() where seller_name='Ext Shop')=100000, 'shop collected 100000 itself');
select pg_temp.ok((select earned_payout from public.seller_balances() where seller_name='Ext Shop')=85000, 'platform still owes the earlier 85000');
select pg_temp.ok((select due from public.seller_balances() where seller_name='Ext Shop')=85000-15000-50000, 'due nets the shop''s 15000 commission: 20000');
reset role;

-- ===== Telegram =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select public.seller_telegram_code((select id from sellers where name='Ext Shop')) as code \gset
select pg_temp.fails($$select public.bot_link_seller_chat('x', 1)$$, 'sellers cannot call the bot function');
reset role;
set role anon;
select pg_temp.fails($$select public.bot_take_seller_notifications(5)$$, 'guests cannot take notifications');
reset role;
set role service_role;
select pg_temp.ok(public.bot_link_seller_chat(:'code', 777) = 'Ext Shop', 'bot links the chat by code');
select pg_temp.ok(public.bot_link_seller_chat(:'code', 888) is null, 'a code works once');
reset role;
select pg_temp.as_user(null); set role anon;
select public.place_order('Bek','+998907778899','Tashkent',null,
  jsonb_build_array(jsonb_build_object('productId',(select id from products where slug='ext-bag'),'quantity',2,'size','M'))) as r4 \gset
reset role;
set role service_role;
create temp table n as select * from public.bot_take_seller_notifications(10);
reset role;
select pg_temp.ok((select count(*) from n where chat_id=777)>=1, 'new order part handed to the bot');
select pg_temp.ok((select items->0->>'quantity' from n where chat_id=777 order by created_at desc limit 1)='2', 'notification lists the items');
set role service_role;
select pg_temp.ok((select count(*) from public.bot_take_seller_notifications(10))=0, 'each part is sent once');
reset role;
select pg_temp.ok((select buyer_name from n where chat_id=777 order by created_at desc limit 1)='Bek', 'group gets the buyer first name');
select pg_temp.ok(not exists (select 1 from n where to_jsonb(n)::text like '%998907778899%' or to_jsonb(n)::text like '%Tashkent%'), 'no phone or address in the group message');
select (select part_id from n where chat_id=777 order by created_at desc limit 1) as gpart \gset
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.fails($$select public.bot_seller_part_action('$$||:'gpart'||$$', 777, 'delivered')$$, 'sellers cannot press group buttons through the API');
reset role;
set role service_role;
select pg_temp.ok((public.bot_seller_part_action(:'gpart', 999, 'delivered', 'X')->>'error')='not_found', 'another chat cannot change the part');
select pg_temp.ok((public.bot_seller_part_action(:'gpart', 777, 'oops', 'X')->>'error')='invalid_action', 'unknown button refused');
select pg_temp.ok((public.bot_seller_part_action(:'gpart', 777, 'delivered', 'Olim')->>'status')='handed_over', 'brought to warehouse from the group');
select pg_temp.ok((public.bot_seller_part_action(:'gpart', 777, 'out_of_stock', 'Olim')->>'error')='status', 'no second answer after delivery');
reset role;
select pg_temp.ok((select seller_note from seller_orders where id=:'gpart') like 'Telegram: Olim%', 'who pressed is noted');
set role service_role;
create temp table dr as select * from public.bot_take_daily_reports(0);
reset role;
select pg_temp.ok((select count(*) from dr where chat_id=777)=1, 'evening report for the linked group');
select pg_temp.ok((select (report->>'orders')::int from dr where chat_id=777)>=1 and (select report ? 'low' from dr where chat_id=777), 'report has orders and low stock');
set role service_role;
select pg_temp.ok((select count(*) from public.bot_take_daily_reports(0))=0, 'one report a day');
select pg_temp.ok((select count(*) from public.bot_take_daily_reports(24))=0, 'no report before the hour');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.ok((select count(*) from seller_telegram)=0, 'EMERALDS does not see Ext Shop chat');
reset role;

-- ===== import =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select public.seller_import_products((select id from sellers where slug='emeralds'), $$[
  {"name":"Shim klassik","price":"250 000","old_price":"300000","category":"erk","sizes":["30","32"],"colors":["Qora"],"stock":"4","images":["https://cdn.x/1.jpg","javascript:alert(1)"]},
  {"name":"","price":"1"},
  {"instagram":"https://www.instagram.com/p/C1abcDEF23/"},
  {"name":"Bad cat","price":"1000","category":"nope"},
  {"instagram":"https://evil.example/p/x"}
]$$::jsonb, true, (select id from categories limit 1)) as imp \gset
reset role;
select pg_temp.ok((:'imp'::jsonb->>'created')::int=2, 'import created 2 of 5 rows');
select pg_temp.ok(jsonb_array_length(:'imp'::jsonb->'errors')=3, 'import reports 3 bad rows');
select pg_temp.ok((select is_active and old_price=300000 and price=250000 from products where name_ru='Shim klassik'), 'table row published with prices');
select pg_temp.ok((select quantity from inventory i join products p on p.id=i.product_id where p.name_ru='Shim klassik')=4, 'imported stock');
select pg_temp.ok((select count(*) from product_images i join products p on p.id=i.product_id where p.name_ru='Shim klassik')=1, 'only https photo links kept');
select pg_temp.ok((select not is_active and specs->>'instagram' like 'https://www.instagram.com/p/%' from products where name_ru='Товар из Instagram'), 'Instagram link becomes a hidden draft');
select pg_temp.ok((select s.slug from products p join sellers s on s.id=p.seller_id where p.name_ru='Shim klassik')='emeralds', 'imported into own shop');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.fails($$select public.seller_import_products((select id from sellers where slug='xway'), '[{"name":"x","price":"1"}]', false, (select id from categories limit 1))$$, 'cannot import into another shop');
reset role;

-- ===== trial report =====
set role anon;
select public.track_product_events(array[(select id from products where slug='ext-bag')], array[(select id from products where slug='ext-bag'),(select id from products where slug='pants')]);
select public.track_product_events(array[(select id from products where slug='ext-bag')], null);
select pg_temp.fails($$select * from product_daily_stats$$, 'guests cannot read view counts');
reset role;
insert into saved_outfits(user_id,name,selected_items) values ('00000000-0000-0000-0000-0000000000d1','Look',
  jsonb_build_array(jsonb_build_object('productId',(select id from products where slug='ext-bag'))));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select public.seller_trial_report((select id from sellers where name='Ext Shop')) as rep \gset
reset role;
select pg_temp.ok((:'rep'::jsonb->>'views')::int=2 and (:'rep'::jsonb->>'look_shows')::int=1, 'report: 2 views, 1 look');
select pg_temp.ok((:'rep'::jsonb->>'saved_looks')::int=1, 'report: 1 saved look');
select pg_temp.ok((:'rep'::jsonb->>'orders')::int>=2, 'report counts orders');
select pg_temp.ok(:'rep'::jsonb->'top'->0->>'name' is not null, 'report lists top products');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select pg_temp.fails($$select public.seller_trial_report((select id from sellers where name='Ext Shop'))$$, 'other shop report is closed');
reset role;

select pg_temp.ok(public.bot_move_seller_chat(777, -1009) = 1, 'group id change keeps the link');
select pg_temp.ok((select chat_id from seller_telegram where seller_id=(select id from sellers where name='Ext Shop')) = -1009, 'link follows the new group id');
select pg_temp.ok(public.bot_move_seller_chat(555, 1) = 0, 'unknown group moves nothing');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1'); set role authenticated;
select pg_temp.fails($$select public.bot_move_seller_chat(-1009, 1)$$, 'shops cannot move the group link');
reset role;

do $$ begin raise notice 'ALL SELLER TOOLS TESTS PASSED'; end $$;
