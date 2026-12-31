drop trigger if exists orders_rate_limit on public.orders;
drop function if exists public.orders_rate_limit();
-- the index orders_created_at_idx is harmless and stays
