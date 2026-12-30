-- Undo db/seller-promo.sql. Orders keep their prices; the site goes back to place_order by itself.
drop function if exists public.place_order_v2(text, text, text, text, jsonb, text);
drop function if exists public.check_promo_code(text);
drop function if exists public.promo_code_live(text);
drop function if exists public.seller_set_promo_code_active(uuid, boolean);
drop function if exists public.seller_add_promo_code(uuid, text, integer, date, integer);
drop function if exists public.seller_set_look_discount(uuid, integer, integer);
drop function if exists public.can_manage_seller(uuid);
alter table public.order_items drop column if exists promo_code_id;
alter table public.order_items drop column if exists seller_discount_percent;
drop table if exists public.seller_promo_codes;
drop table if exists public.seller_discounts;
