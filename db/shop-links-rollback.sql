-- Undo db/shop-links.sql. The visit counts are lost; shops are not touched.
drop function if exists public.seller_link_visits(date, date);
drop function if exists public.log_seller_visit(text, text);
drop table if exists public.seller_link_daily;
