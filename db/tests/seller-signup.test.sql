-- Local test for db/seller-signup.sql; runs after db/tests/sellers.test.sql and db/seller-applications.sql.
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

\ir ../seller-signup.sql
\ir ../seller-signup.sql

insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000f1','new@shop.test'),
  ('00000000-0000-0000-0000-0000000000f2','two@shop.test');

-- not signed in
select pg_temp.as_user(null); set role anon;
select pg_temp.fails($$select public.submit_my_seller_application('Moda','Ali','901234567','moda.uz',null,null,'uz')$$, 'guest cannot use the account form');
reset role;

-- applicant
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1'); set role authenticated;
select pg_temp.fails($$select public.submit_my_seller_application('Moda','Ali','901234567',null,null,null,'uz')$$, 'needs Instagram or Telegram');
select public.submit_my_seller_application('Moda Uz','Ali','90 123 45 67','https://instagram.com/Moda.Uz/',null,'Ko''ylaklar','uz');
select pg_temp.ok((select status from public.my_seller_application())='new', 'applicant sees own application as new');
select pg_temp.ok((select phone from public.my_seller_application())='+998901234567', 'phone normalised');
select pg_temp.ok((select instagram from public.my_seller_application())='moda.uz', 'instagram normalised');
select public.submit_my_seller_application('Moda Uzbekistan','Ali','901234567','moda.uz','@moda_tg',null,'uz');
select pg_temp.ok((select count(*) from seller_applications)=0, 'applicant cannot read the applications table');
select pg_temp.fails($$select public.admin_approve_seller_application((select id from public.my_seller_application()))$$, 'applicant cannot approve self');
select pg_temp.fails($$select * from public.bot_take_seller_applications()$$, 'applicant cannot take bot notifications');
reset role;
select pg_temp.ok((select count(*) from seller_applications where user_id='00000000-0000-0000-0000-0000000000f1')=1, 'editing an open application keeps one row');
select pg_temp.ok((select email from seller_applications where user_id='00000000-0000-0000-0000-0000000000f1')='new@shop.test', 'email taken from the account');

-- bot takes new applications once
set role service_role;
select pg_temp.ok((select count(*) from public.bot_take_seller_applications())=1, 'bot gets the new application');
select pg_temp.ok((select count(*) from public.bot_take_seller_applications())=0, 'and only once');
reset role;

-- admin approves
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_approve_seller_application((select id from seller_applications where user_id='00000000-0000-0000-0000-0000000000f1'), 10, '2027-04-01');
select pg_temp.ok((select status from seller_applications where user_id='00000000-0000-0000-0000-0000000000f1')='accepted', 'application accepted');
select pg_temp.ok((select slug from sellers where name='Moda Uzbekistan')='moda-uzbekistan', 'slug made from the name');
select pg_temp.ok((select sku_prefix from sellers where name='Moda Uzbekistan')='MODA', 'sku prefix made from the name');
select pg_temp.ok((select commission_percent from sellers where name='Moda Uzbekistan')=10, 'commission set');
select pg_temp.ok((select instagram from sellers where name='Moda Uzbekistan')='moda.uz', 'instagram carried to the shop');
select pg_temp.ok(public.admin_approve_seller_application((select id from seller_applications where user_id='00000000-0000-0000-0000-0000000000f1'))
  = (select id from sellers where name='Moda Uzbekistan'), 'approving twice returns the same shop');
reset role;
select pg_temp.ok((select count(*) from seller_members m join sellers s on s.id=m.seller_id where s.name='Moda Uzbekistan' and m.user_id='00000000-0000-0000-0000-0000000000f1')=1, 'applicant linked to the new shop');

-- name clash: second shop with the same name gets new slug and prefix
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000f3','three@shop.test');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3'); set role authenticated;
select public.submit_my_seller_application('Мода Узбекистан','Сардор','901110000','moda2',null,null,'ru');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_approve_seller_application((select id from seller_applications where user_id='00000000-0000-0000-0000-0000000000f3'));
reset role;
select pg_temp.ok((select slug from sellers s join seller_applications a on a.seller_id=s.id where a.user_id='00000000-0000-0000-0000-0000000000f3')='moda-uzbekistan-2', 'cyrillic name transliterated, slug made unique');
select pg_temp.ok((select sku_prefix from sellers s join seller_applications a on a.seller_id=s.id where a.user_id='00000000-0000-0000-0000-0000000000f3')='MODA2', 'prefix made unique');

-- a seller cannot apply again
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1'); set role authenticated;
select pg_temp.fails($$select public.submit_my_seller_application('Again','Ali','901234567','moda.uz',null,null,'uz')$$, 'existing seller cannot apply again');

-- seller fills the profile
select public.seller_update_shop((select id from sellers where name='Moda Uzbekistan'), 'Moda Uzbekistan', 'https://x/logo.jpg', 'https://x/cover.jpg',
  '+998901234567', '@moda_tg', '@Moda.Uz', 'https://t.me/moda_channel', 'Ayollar kiyimlari');
select pg_temp.ok((select tg_channel from sellers where name='Moda Uzbekistan')='moda_channel', 'channel saved');
select pg_temp.ok((select description from sellers where name='Moda Uzbekistan')='Ayollar kiyimlari', 'description saved');
select pg_temp.fails($$select public.seller_update_shop((select id from sellers where slug='emeralds'),'Hack',null,null,null,null,null,null,null)$$, 'cannot edit another shop');
select pg_temp.fails($$select public.seller_update_shop((select id from sellers where name='Moda Uzbekistan'),'M',null,null,null,null,null,null,null)$$, 'name too short');
reset role;

-- admin rejects
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2'); set role authenticated;
select public.submit_my_seller_application('Bek Shop','Bek','901112233',null,'bek_shop',null,'ru');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_reject_seller_application((select id from seller_applications where user_id='00000000-0000-0000-0000-0000000000f2'), 'Instagram yo''q');
select pg_temp.fails($$select public.admin_reject_seller_application((select id from seller_applications where user_id='00000000-0000-0000-0000-0000000000f1'), 'no')$$, 'cannot reject an approved application');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2'); set role authenticated;
select pg_temp.ok((select status from public.my_seller_application())='rejected', 'applicant sees the rejection');
select pg_temp.ok((select admin_note from public.my_seller_application())='Instagram yo''q', 'and the reason');
select public.submit_my_seller_application('Bek Shop','Bek','901112233','bek.shop','bek_shop',null,'ru');
select pg_temp.ok((select status from public.my_seller_application())='new', 'can apply again after a rejection');
reset role;

-- /sell form: guest still works, signed-in applicant is tied to the account
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000f4','four@shop.test');
select pg_temp.as_user(null); set role anon;
select public.submit_seller_application('Guest Shop','Guest','901230000','guest.shop',null,'{women}','lt20',null,'uz');
reset role;
select pg_temp.ok((select user_id from seller_applications where shop_name='Guest Shop') is null, 'guest application has no account');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4'); set role authenticated;
select public.submit_seller_application('Four Shop','Four','901230004','four.shop',null,'{men}','20-100',null,'uz');
select public.submit_seller_application('Four Shop 2','Four','901230004','four.shop',null,'{men}','20-100',null,'uz');
select pg_temp.ok((select shop_name from public.my_seller_application())='Four Shop 2', '/sell application tied to the account and edited in place');
reset role;
select pg_temp.ok((select count(*) from seller_applications where user_id='00000000-0000-0000-0000-0000000000f4')=1, 'one row for the account');
select pg_temp.ok((select email from seller_applications where user_id='00000000-0000-0000-0000-0000000000f4')='four@shop.test', 'account email recorded');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1'); set role authenticated;
select pg_temp.fails($$select public.submit_seller_application('Again','Ali','901234567','moda.uz',null,'{}',null,null,'uz')$$, 'a seller cannot apply again on /sell');
reset role;

\echo 'ALL SELLER SIGNUP TESTS PASSED'
\ir ../seller-signup-rollback.sql
\ir ../seller-signup.sql
\echo 'ROLLBACK AND RE-APPLY OK'
