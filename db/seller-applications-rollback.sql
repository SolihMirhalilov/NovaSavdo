-- Undo db/seller-applications.sql. Deletes every application received.
begin;
drop function if exists public.submit_seller_application(text,text,text,text,text,text[],text,text,text);
drop table if exists public.seller_applications;
commit;
