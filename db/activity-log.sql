-- Journal for the main admin: who added or changed what (products, stock, prices, shop orders, discounts, shops).
-- One row per change. Updates keep only the fields that changed, as {"field": [old, new]}.
-- Who: the signed-in account (admin or a shop's member), "bot" for the Telegram bot / server, "system" otherwise.
-- Only admins can read it. Nobody can write to it directly; the triggers below fill it.
-- Run after the other seller files: tables that don't exist yet are skipped, run this file again after adding them.
-- Rollback: db/activity-log-rollback.sql

create table if not exists public.activity_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_email text,
  actor_kind text not null default 'system' check (actor_kind in ('admin', 'seller', 'bot', 'system')),
  seller_id uuid references public.sellers (id) on delete set null,
  entity text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  row_id text,
  title text,
  changes jsonb not null default '{}'::jsonb
);

create index if not exists activity_log_at_idx on public.activity_log (at desc);
create index if not exists activity_log_seller_idx on public.activity_log (seller_id, at desc);
create index if not exists activity_log_actor_idx on public.activity_log (actor, at desc);

alter table public.activity_log enable row level security;
drop policy if exists "admin read" on public.activity_log;
create policy "admin read" on public.activity_log
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
revoke insert, update, delete on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

create or replace function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  _old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  _row jsonb := coalesce(_new, _old);
  _skip text[] := array['updated_at', 'created_at', 'popularity', 'status_changed_at'];
  _changes jsonb := '{}'::jsonb;
  _key text;
  _uid uuid := auth.uid();
  _kind text;
  _seller uuid;
  _title text;
  _product jsonb;
begin
  if tg_op = 'UPDATE' then
    for _key in select jsonb_object_keys(_new) loop
      if not (_key = any(_skip)) and (_new -> _key) is distinct from (_old -> _key) then
        _changes := _changes || jsonb_build_object(_key, jsonb_build_array(_old -> _key, _new -> _key));
      end if;
    end loop;
    if _changes = '{}'::jsonb then return null; end if;
  end if;

  -- which shop and what to call the row
  if tg_table_name = 'products' then
    _seller := (_row ->> 'seller_id')::uuid;
    _title := coalesce(nullif(_row ->> 'name_uz', ''), _row ->> 'name_ru');
  elsif tg_table_name in ('inventory', 'product_variants') then
    select to_jsonb(p) into _product from products p where p.id = (_row ->> 'product_id')::uuid;
    _seller := (_product ->> 'seller_id')::uuid;
    _title := coalesce(nullif(_product ->> 'name_uz', ''), _product ->> 'name_ru')
      || coalesce(' (' || nullif(concat_ws(', ', _row ->> 'size', _row ->> 'color'), '') || ')', '');
  elsif tg_table_name = 'sellers' then
    _seller := (_row ->> 'id')::uuid;
    _title := _row ->> 'name';
  elsif tg_table_name = 'seller_orders' then
    _seller := (_row ->> 'seller_id')::uuid;
    _title := '#' || coalesce(_row ->> 'order_number', '');
  else
    _seller := (_row ->> 'seller_id')::uuid;
    _title := coalesce(_row ->> 'name', _row ->> 'code', _row ->> 'title');
  end if;

  if _uid is not null then
    _kind := case when public.has_role(_uid, 'admin') then 'admin' else 'seller' end;
  elsif coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                 nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then
    _kind := 'bot';
  else
    _kind := 'system';
  end if;

  insert into activity_log (actor, actor_email, actor_kind, seller_id, entity, action, row_id, title, changes)
  values (
    _uid,
    (select email from auth.users where id = _uid),
    _kind,
    case when exists (select 1 from sellers where id = _seller) then _seller end,
    tg_table_name,
    lower(tg_op),
    coalesce(_row ->> 'id', _row ->> 'product_id'),
    left(_title, 200),
    case when tg_op = 'UPDATE' then _changes
         when tg_op = 'INSERT' then _new - _skip
         else _old - _skip end
  );
  return null;
end;
$$;

revoke all on function public.log_activity() from public, anon, authenticated;

-- Attach to every table that exists now. Buyers' own orders (orders, order_items) are not logged.
do $$
declare
  _t text;
begin
  foreach _t in array array[
    'products', 'inventory', 'product_variants', 'sellers', 'seller_members',
    'seller_orders', 'seller_payouts', 'seller_discounts', 'seller_promo_codes'
  ] loop
    if to_regclass('public.' || _t) is not null then
      execute format('drop trigger if exists log_activity on public.%I', _t);
      execute format(
        'create trigger log_activity after insert or update or delete on public.%I for each row execute function public.log_activity()',
        _t);
    end if;
  end loop;
end;
$$;
