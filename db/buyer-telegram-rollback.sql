-- Undo db/buyer-telegram.sql. Linked chats are forgotten; orders are not touched.
drop function if exists public.bot_take_buyer_steps(integer);
drop function if exists public.bot_link_order_chat(text, bigint);
drop function if exists public.order_telegram_code(uuid, text);
drop function if exists public.order_buyer_step(uuid);
drop table if exists public.order_telegram_codes;
drop table if exists public.order_telegram;
