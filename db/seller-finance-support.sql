-- Seller cabinet, part 3: «Финансы» (the shop's own income and expenses next to its real sales on
-- Nuqta, with monthly figures) and «Поддержка» (a chat between a shop and the Nuqta admin).
--   * seller_finance_entries: what the shop types in itself (purchase of goods, logistics, tax,
--     marketing, rent, salaries, packaging, other; and income outside Nuqta). Nuqta sets no rates:
--     tax and every other cost is the amount the seller enters.
--   * seller_finance_months(): sales from seller_orders (cancelled and "out of stock" parts left
--     out) and the entries, summed by month, for the shop's members and the admin.
--   * support_messages: one conversation per shop. Sellers write with seller_support_send(), the
--     admin answers with admin_support_send(); both sides mark read; the bot sends new messages to
--     Telegram once (seller -> admin chats, admin -> the shop's linked group).
-- Needs db/sellers.sql and db/seller-open-shop.sql. Safe to run again.
-- Rollback: db/seller-finance-support-rollback.sql
begin;

-- ===== the shop's own ledger =====
create table if not exists public.seller_finance_entries (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  entry_date date not null default current_date,
  direction text not null check (direction in ('income','expense')),
  category text not null check (category in
    ('goods','logistics','tax','marketing','rent','salary','packaging','fees','other','offline_sales','other_income')),
  amount numeric(14,0) not null check (amount > 0 and amount <= 100000000000),
  note text check (note is null or char_length(note) <= 300),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- income categories only with income, expense categories only with expenses
  constraint seller_finance_entries_kind check ((direction = 'income') = (category in ('offline_sales','other_income')))
);
create index if not exists seller_finance_entries_seller_idx on public.seller_finance_entries(seller_id, entry_date desc);

grant select, insert, update, delete on public.seller_finance_entries to authenticated;
grant all on public.seller_finance_entries to service_role;
alter table public.seller_finance_entries enable row level security;

drop policy if exists "seller own finance" on public.seller_finance_entries;
create policy "seller own finance" on public.seller_finance_entries for all to authenticated
  using (public.is_seller_member(seller_id)) with check (public.is_seller_member(seller_id));
drop policy if exists "admin finance read" on public.seller_finance_entries;
create policy "admin finance read" on public.seller_finance_entries for select to authenticated
  using (public.has_role(auth.uid(),'admin'));

create or replace function public.seller_finance_entry_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  if tg_op = 'UPDATE' then
    new.seller_id := old.seller_id;           -- an entry stays with its shop
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_at := now();
  else
    new.created_by := auth.uid();
  end if;
  if new.entry_date > current_date + 366 or new.entry_date < date '2020-01-01' then
    raise exception 'invalid_date';
  end if;
  return new;
end $$;
revoke all on function public.seller_finance_entry_guard() from public, anon, authenticated;
drop trigger if exists seller_finance_entries_guard on public.seller_finance_entries;
create trigger seller_finance_entries_guard before insert or update on public.seller_finance_entries
  for each row execute function public.seller_finance_entry_guard();

-- ===== sales and entries by month (Tashkent time) for members and the admin =====
-- kind: 'sales' (category 'received' = the buyer got it, 'open' = on the way), 'income', 'expense'.
create or replace function public.seller_finance_months(_sellers uuid[], _from date, _to date)
returns table(seller_id uuid, month date, kind text, category text, amount numeric, commission numeric,
              items int, cnt int)
language plpgsql stable security definer set search_path = public as $$
declare _admin boolean := public.has_role(auth.uid(),'admin');
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  if _from is null or _to is null or _to < _from or _to - _from > 3700 then raise exception 'invalid_period'; end if;
  return query
  with allowed as (
    select s.id from sellers s
     where s.id = any(coalesce(_sellers, '{}'))
       and (_admin or exists (select 1 from seller_members m where m.seller_id = s.id and m.user_id = auth.uid()))
  ), sales as (
    select o.seller_id as sid,
           date_trunc('month', timezone('Asia/Tashkent', o.created_at))::date as m,
           case when o.received_at is not null then 'received' else 'open' end as cat,
           o.total, o.commission, o.items_count
      from seller_orders o join allowed a on a.id = o.seller_id
     where o.status not in ('cancelled','rejected')
       and timezone('Asia/Tashkent', o.created_at)::date between _from and _to
  )
  select s.sid, s.m, 'sales'::text, s.cat, sum(s.total), sum(s.commission), sum(s.items_count)::int, count(*)::int
    from sales s group by s.sid, s.m, s.cat
  union all
  select e.seller_id, date_trunc('month', e.entry_date)::date, e.direction, e.category,
         sum(e.amount), 0::numeric, 0, count(*)::int
    from seller_finance_entries e join allowed a on a.id = e.seller_id
   where e.entry_date between _from and _to
   group by e.seller_id, date_trunc('month', e.entry_date), e.direction, e.category;
end $$;
revoke all on function public.seller_finance_months(uuid[], date, date) from public, anon;
grant execute on function public.seller_finance_months(uuid[], date, date) to authenticated;

-- ===== support chat: one conversation per shop =====
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  from_admin boolean not null,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  notified_at timestamptz
);
create index if not exists support_messages_seller_idx on public.support_messages(seller_id, created_at desc);
create index if not exists support_messages_unread_idx on public.support_messages(seller_id, from_admin) where read_at is null;
create index if not exists support_messages_notify_idx on public.support_messages(created_at) where notified_at is null;

grant select on public.support_messages to authenticated;
grant all on public.support_messages to service_role;
alter table public.support_messages enable row level security;
drop policy if exists "support members read" on public.support_messages;
create policy "support members read" on public.support_messages for select to authenticated
  using (public.is_seller_member(seller_id) or public.has_role(auth.uid(),'admin'));

create or replace function public.seller_support_send(_seller uuid, _body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare _text text := btrim(coalesce(_body, '')); _id uuid;
begin
  if not public.is_seller_member(_seller) then raise exception 'forbidden'; end if;
  if _text = '' then raise exception 'empty_message'; end if;
  if char_length(_text) > 2000 then raise exception 'message_too_long'; end if;
  if (select count(*) from support_messages where seller_id = _seller and not from_admin
        and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too_many_messages';
  end if;
  insert into support_messages(seller_id, from_admin, author_id, body)
  values (_seller, false, auth.uid(), _text) returning id into _id;
  return _id;
end $$;
revoke all on function public.seller_support_send(uuid, text) from public, anon;
grant execute on function public.seller_support_send(uuid, text) to authenticated;

create or replace function public.admin_support_send(_seller uuid, _body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare _text text := btrim(coalesce(_body, '')); _id uuid;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  if not exists (select 1 from sellers where id = _seller) then raise exception 'seller_not_found'; end if;
  if _text = '' then raise exception 'empty_message'; end if;
  if char_length(_text) > 2000 then raise exception 'message_too_long'; end if;
  insert into support_messages(seller_id, from_admin, author_id, body)
  values (_seller, true, auth.uid(), _text) returning id into _id;
  -- answering means the admin has read the conversation
  update support_messages set read_at = now() where seller_id = _seller and not from_admin and read_at is null;
  return _id;
end $$;
revoke all on function public.admin_support_send(uuid, text) from public, anon;
grant execute on function public.admin_support_send(uuid, text) to authenticated;

-- _as_admin: the admin reads the seller's messages; otherwise a member reads the admin's answers.
create or replace function public.support_mark_read(_seller uuid, _as_admin boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if _as_admin then
    if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  elsif not public.is_seller_member(_seller) then raise exception 'forbidden';
  end if;
  update support_messages set read_at = now()
   where seller_id = _seller and from_admin = not coalesce(_as_admin, false) and read_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.support_mark_read(uuid, boolean) from public, anon;
grant execute on function public.support_mark_read(uuid, boolean) to authenticated;

-- The admin's list of conversations, newest first.
create or replace function public.admin_support_threads()
returns table(seller_id uuid, seller_name text, seller_status text, last_body text, last_at timestamptz,
              last_from_admin boolean, unread int, total int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  return query
  select s.id, s.name, s.status, l.body, l.created_at, l.from_admin,
         (select count(*)::int from support_messages u where u.seller_id = s.id and not u.from_admin and u.read_at is null),
         (select count(*)::int from support_messages t where t.seller_id = s.id)
    from sellers s
    join lateral (select m.body, m.created_at, m.from_admin from support_messages m
                   where m.seller_id = s.id order by m.created_at desc limit 1) l on true
   order by l.created_at desc;
end $$;
revoke all on function public.admin_support_threads() from public, anon;
grant execute on function public.admin_support_threads() to authenticated;

-- ===== bot: each new message once to Telegram =====
-- Seller messages go to the admin chats (chat_id null here; the bot uses its admin list),
-- admin answers go to the shop's linked group, when it has one.
create or replace function public.bot_take_support_messages(_limit int default 20)
returns table(id uuid, seller_id uuid, seller_name text, from_admin boolean, body text, chat_id bigint,
              created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select m.id from support_messages m
     where m.notified_at is null and m.created_at > now() - interval '1 day'
     order by m.created_at limit greatest(1, least(coalesce(_limit, 20), 50))
     for update skip locked
  ), done as (
    update support_messages m set notified_at = now() from picked p where m.id = p.id
    returning m.id, m.seller_id, m.from_admin, m.body, m.created_at
  )
  select d.id, d.seller_id, s.name, d.from_admin, d.body,
         case when d.from_admin then (select t.chat_id from seller_telegram t where t.seller_id = d.seller_id) end,
         d.created_at
    from done d join sellers s on s.id = d.seller_id
   order by d.created_at;
end $$;
revoke all on function public.bot_take_support_messages(int) from public, anon, authenticated;
grant execute on function public.bot_take_support_messages(int) to service_role;

commit;
