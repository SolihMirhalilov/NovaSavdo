-- Undo db/seller-finance-support.sql. This deletes the sellers' finance entries and the support chat.
begin;
drop function if exists public.bot_take_support_messages(int);
drop function if exists public.admin_support_threads();
drop function if exists public.support_mark_read(uuid, boolean);
drop function if exists public.admin_support_send(uuid, text);
drop function if exists public.seller_support_send(uuid, text);
drop table if exists public.support_messages;
drop function if exists public.seller_finance_months(uuid[], date, date);
drop table if exists public.seller_finance_entries;
drop function if exists public.seller_finance_entry_guard();
commit;
