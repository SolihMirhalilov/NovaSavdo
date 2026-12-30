-- Undo db/assembly-point.sql. Shop parts keep their statuses.
drop function if exists public.admin_assembly_board(integer);
drop function if exists public.admin_set_part_received(uuid, boolean);
alter table public.seller_orders drop column if exists received_by;
alter table public.seller_orders drop column if exists received_at;
drop table if exists public.assembly_points;
