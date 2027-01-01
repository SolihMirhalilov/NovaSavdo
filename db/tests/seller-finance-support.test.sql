-- Local test for db/seller-finance-support.sql; runs after db/tests/seller-shop-extras.test.sql.
-- Last line: ALL FINANCE AND SUPPORT TESTS PASSED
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

-- received_at comes from db/assembly-point.sql on the live database
alter table public.seller_orders add column if not exists received_at timestamptz;

\ir ../seller-finance-support.sql
\ir ../seller-finance-support.sql

-- people: the owner of "Fin Moda", a stranger, and the admin
insert into auth.users(id,email) values
  ('f1000000-0000-0000-0000-000000000001','owner@fin.test'),
  ('f1000000-0000-0000-0000-000000000002','other@fin.test');
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001'); set role authenticated;
select public.open_my_shop('Fin Moda','Malika','90 555 66 77','fin.moda',null);
reset role;
select pg_temp.as_user('f1000000-0000-0000-0000-000000000002'); set role authenticated;
select public.open_my_shop('Other Shop','Other','90 555 66 78','other.shop',null);
reset role;
create temp table ids as
  select (select id from sellers where name='Fin Moda') as fin,
         (select id from sellers where name='Other Shop') as oth,
         (select user_id from user_roles where role='admin' limit 1) as adm;
grant select on ids to authenticated;

-- two sales for Fin Moda (published): one received, one cancelled (left out)
update sellers set status = 'active' where id = (select fin from ids);
insert into products(slug,sku,name_ru,category_id,price,seller_id,is_active)
select 'fin-dress','FM-1','Платье',(select id from categories limit 1),100000,(select fin from ids),true;
insert into orders(id,customer_name,phone,total,status,created_at) values
  ('f2000000-0000-0000-0000-000000000001','Ali Valiyev','+998901234567',200000,'new', timestamptz '2026-12-10 12:00+05'),
  ('f2000000-0000-0000-0000-000000000002','Ali Valiyev','+998901234567',100000,'new', timestamptz '2026-12-11 12:00+05');
insert into order_items(order_id,product_id,name,price,quantity)
select o, (select id from products where slug='fin-dress'), 'Платье', 100000, q
  from (values ('f2000000-0000-0000-0000-000000000001'::uuid, 2), ('f2000000-0000-0000-0000-000000000002'::uuid, 1)) v(o,q);
update seller_orders set created_at = timestamptz '2026-12-10 12:00+05', received_at = now(),
       commission_percent = 10, commission = 20000, payout = 180000
 where order_id = 'f2000000-0000-0000-0000-000000000001';
update orders set status = 'cancelled' where id = 'f2000000-0000-0000-0000-000000000002';

-- the owner writes expenses and offline income; a wrong pair is refused
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001'); set role authenticated;
insert into seller_finance_entries(seller_id,entry_date,direction,category,amount,note)
values ((select fin from ids),'2026-12-05','expense','goods',50000,'  закупка  '),
       ((select fin from ids),'2026-12-20','expense','tax',8000,null),
       ((select fin from ids),'2026-11-20','expense','marketing',7000,null),
       ((select fin from ids),'2026-12-21','income','offline_sales',30000,null);
select pg_temp.ok((select note from seller_finance_entries where category='goods') = 'закупка', 'note is trimmed');
select pg_temp.ok((select created_by from seller_finance_entries where category='goods') = 'f1000000-0000-0000-0000-000000000001', 'author is the signed-in user');
select pg_temp.fails($$insert into seller_finance_entries(seller_id,direction,category,amount) values ((select fin from ids),'income','goods',1)$$, 'income with an expense category refused');
select pg_temp.fails($$insert into seller_finance_entries(seller_id,direction,category,amount) values ((select fin from ids),'expense','goods',0)$$, 'zero amount refused');
select pg_temp.fails($$insert into seller_finance_entries(seller_id,direction,category,amount) values ((select oth from ids),'expense','goods',10)$$, 'cannot write to another shop');
-- an entry cannot be moved to another shop
update seller_finance_entries set seller_id = (select oth from ids), amount = 9000 where category='tax';
select pg_temp.ok((select seller_id = (select fin from ids) and amount = 9000 from seller_finance_entries where category='tax'), 'edit keeps the shop');

select pg_temp.ok((select sum(amount) from seller_finance_months(array[(select fin from ids)], '2026-12-01','2026-12-31') where kind='sales') = 200000, 'December sales: the cancelled part is left out');
select pg_temp.ok((select commission from seller_finance_months(array[(select fin from ids)], '2026-12-01','2026-12-31') where kind='sales') = 20000, 'commission comes from the order');
select pg_temp.ok((select category from seller_finance_months(array[(select fin from ids)], '2026-12-01','2026-12-31') where kind='sales') = 'received', 'received sale marked');
select pg_temp.ok((select sum(amount) from seller_finance_months(array[(select fin from ids)], '2026-12-01','2026-12-31') where kind='expense') = 59000, 'December expenses');
select pg_temp.ok((select count(*) from seller_finance_months(array[(select fin from ids)], '2026-11-01','2026-12-31') where kind='expense' and month = '2026-11-01') = 1, 'November grouped apart');
select pg_temp.ok((select count(*) from seller_finance_months(array[(select fin from ids),(select oth from ids)], '2026-01-01','2026-12-31') where seller_id = (select oth from ids)) = 0, 'other shops left out for a member');
select pg_temp.fails($$select * from seller_finance_months(array[(select fin from ids)], '2026-12-31','2026-12-01')$$, 'backwards period refused');
reset role;

-- a stranger sees nothing
select pg_temp.as_user('f1000000-0000-0000-0000-000000000002'); set role authenticated;
select pg_temp.ok((select count(*) from seller_finance_entries where seller_id=(select fin from ids)) = 0, 'stranger sees no entries');
select pg_temp.ok((select count(*) from seller_finance_months(array[(select fin from ids)], '2026-01-01','2026-12-31')) = 0, 'stranger gets no months');
reset role;
select pg_temp.as_user(null); set role anon;
select pg_temp.fails($$select * from seller_finance_months(array[(select fin from ids)], '2026-01-01','2026-12-31')$$, 'guest refused');
reset role;

-- the admin reads every shop but does not write entries
select pg_temp.as_user((select adm from ids)); set role authenticated;
select pg_temp.ok((select count(*) from seller_finance_entries where seller_id=(select fin from ids)) = 4, 'admin reads entries');
select pg_temp.ok((select sum(amount) from seller_finance_months(array[(select fin from ids),(select oth from ids)], '2026-12-01','2026-12-31') where kind='sales') = 200000, 'admin reads months');
select pg_temp.fails($$insert into seller_finance_entries(seller_id,direction,category,amount) values ((select oth from ids),'expense','goods',10)$$, 'admin does not write seller entries');
reset role;

-- ===== support chat =====
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001'); set role authenticated;
select public.seller_support_send((select fin from ids), '  Здравствуйте, как добавить товар?  ');
select pg_temp.fails($$select public.seller_support_send((select fin from ids), '   ')$$, 'empty message refused');
select pg_temp.fails($$select public.seller_support_send((select oth from ids), 'hi')$$, 'cannot write for another shop');
select pg_temp.fails($$select public.admin_support_send((select fin from ids), 'hi')$$, 'seller cannot answer as admin');
select pg_temp.fails($$insert into support_messages(seller_id,from_admin,body) values ((select fin from ids), true, 'fake')$$, 'no direct insert');
select pg_temp.ok((select body from support_messages where seller_id=(select fin from ids)) = 'Здравствуйте, как добавить товар?', 'message trimmed and visible to the member');
reset role;

select pg_temp.as_user('f1000000-0000-0000-0000-000000000002'); set role authenticated;
select pg_temp.ok((select count(*) from support_messages where seller_id=(select fin from ids)) = 0, 'stranger does not see the chat');
reset role;

-- the bot sends the seller message once, to the admin chats (no shop chat id)
select pg_temp.ok((select chat_id is null and not from_admin from public.bot_take_support_messages(20) where seller_name='Fin Moda'), 'bot takes the seller message');
select pg_temp.ok((select count(*) from public.bot_take_support_messages(20)) = 0, 'sent once');

select pg_temp.as_user((select adm from ids)); set role authenticated;
select pg_temp.ok((select unread from public.admin_support_threads() where seller_id=(select fin from ids)) = 1, 'admin sees one unread');
select pg_temp.ok((select count(*) from public.admin_support_threads() where seller_id=(select oth from ids)) = 0, 'shops with no messages are not listed');
select public.admin_support_send((select fin from ids), 'Откройте «Товары» и нажмите «Добавить».');
select pg_temp.ok((select unread from public.admin_support_threads() where seller_id=(select fin from ids)) = 0, 'answering marks the seller message read');
select pg_temp.ok((select last_from_admin from public.admin_support_threads() where seller_id=(select fin from ids)), 'last message is the answer');
reset role;

insert into public.seller_telegram(seller_id, chat_id) values ((select fin from ids), -100123);
select pg_temp.ok((select chat_id from public.bot_take_support_messages(20) where from_admin) = -100123, 'answer goes to the shop group');

select pg_temp.as_user('f1000000-0000-0000-0000-000000000001'); set role authenticated;
select pg_temp.ok((select count(*) from support_messages where seller_id=(select fin from ids) and from_admin and read_at is null) = 1, 'seller has one unread answer');
select pg_temp.ok(public.support_mark_read((select fin from ids), false) = 1, 'seller marks it read');
select pg_temp.fails($$select public.support_mark_read((select fin from ids), true)$$, 'seller cannot mark as admin');
reset role;
select pg_temp.as_user(null); set role anon;
select pg_temp.fails($$select public.seller_support_send((select fin from ids), 'hi')$$, 'guest cannot write');
reset role;
select pg_temp.fails($$set role authenticated; select public.bot_take_support_messages(20)$$, 'bot function is not for users');
reset role;

-- rate limit: 30 messages in 10 minutes
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001'); set role authenticated;
do $$ begin for i in 1..29 loop perform public.seller_support_send((select fin from ids), 'msg ' || i); end loop; end $$;
select pg_temp.fails($$select public.seller_support_send((select fin from ids), 'one more')$$, 'too many messages refused');
reset role;

-- rollback and apply again
\ir ../seller-finance-support-rollback.sql
\ir ../seller-finance-support.sql
select 'ALL FINANCE AND SUPPORT TESTS PASSED';
