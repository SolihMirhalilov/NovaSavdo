alter type public.app_role add value if not exists 'owner';
alter type public.app_role add value if not exists 'product_manager';
alter type public.app_role add value if not exists 'order_manager';
alter type public.app_role add value if not exists 'inventory_manager';
alter type public.order_status add value if not exists 'pending' after 'new';
alter type public.order_status add value if not exists 'processing' after 'confirmed';
alter type public.order_status add value if not exists 'ready' after 'processing';

alter table public.orders add column if not exists internal_note text check (internal_note is null or char_length(internal_note) <= 2000);
alter table public.categories add column if not exists description_ru text, add column if not exists description_uz text, add column if not exists description_en text;
alter table public.promotions add column if not exists product_ids uuid[] not null default '{}';
alter table public.home_widgets add column if not exists starts_at timestamptz;
alter table public.store_settings
  add column if not exists email text, add column if not exists telegram text, add column if not exists instagram text,
  add column if not exists logo text, add column if not exists delivery_info text, add column if not exists return_policy text,
  add column if not exists currency text not null default 'UZS', add column if not exists languages text[] not null default array['uz','ru','en'];

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  change int not null,
  quantity_after int not null,
  reason text not null default 'adjustment' check (reason in ('order','adjustment','incoming','return','import')),
  note text check (note is null or char_length(note) <= 300),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index on public.inventory_movements(product_id, created_at desc);
grant select on public.inventory_movements to authenticated;
grant all on public.inventory_movements to service_role;
alter table public.inventory_movements enable row level security;
create policy "admin read movements" on public.inventory_movements for select to authenticated using (public.has_role(auth.uid(),'admin'));

create or replace function public.log_inventory_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.quantity is distinct from old.quantity then
    insert into inventory_movements(product_id, change, quantity_after, reason, note, created_by)
    values (new.product_id, new.quantity - old.quantity, new.quantity,
            coalesce(nullif(current_setting('app.stock_reason', true),''), 'adjustment'),
            nullif(current_setting('app.stock_note', true),''), auth.uid());
  end if;
  return new;
end $$;
create trigger inventory_log after update on public.inventory for each row execute function public.log_inventory_change();

-- admin stock adjustment with reason
create or replace function public.adjust_stock(_product uuid, _delta int, _reason text, _note text) returns int
language plpgsql security definer set search_path=public as $$
declare q int;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  if _reason not in ('adjustment','incoming','return') then raise exception 'invalid_reason'; end if;
  perform set_config('app.stock_reason', _reason, true);
  perform set_config('app.stock_note', left(coalesce(_note,''),300), true);
  insert into inventory(product_id, quantity) values (_product, 0) on conflict do nothing;
  update inventory set quantity = quantity + _delta, updated_at = now() where product_id = _product returning quantity into q;
  if q < 0 then raise exception 'negative_stock'; end if;
  return q;
end $$;
revoke all on function public.adjust_stock(uuid,int,text,text) from public;
grant execute on function public.adjust_stock(uuid,int,text,text) to authenticated;

create table public.import_history (
  id uuid primary key default gen_random_uuid(),
  file_name text not null, created_count int not null default 0, updated_count int not null default 0,
  skipped_count int not null default 0, errors jsonb not null default '[]'::jsonb,
  created_by uuid, created_at timestamptz not null default now()
);
grant select, insert on public.import_history to authenticated;
grant all on public.import_history to service_role;
alter table public.import_history enable row level security;
create policy "admin import history" on public.import_history for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));