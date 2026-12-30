-- Shop link with a visit counter (vision doc, MVP 2): every shop gets its page /shop/<slug>
-- and posts it in stories; nuqta counts visits so the admin sees whether a free shop keeps
-- its promise to advertise nuqta.
--
-- Counted: a visit to /shop/<slug> (source 'page') and any page opened with ?from=<slug>
-- (source 'ref', for links to one item or a look). The browser counts one visit per shop per
-- tab session. Only daily totals are kept: no IP, no device, no account.
--
-- Needs db/sellers.sql first. Safe to run twice. Rollback: db/shop-links-rollback.sql.

create table if not exists public.seller_link_daily (
  seller_id uuid not null references public.sellers(id) on delete cascade,
  day date not null default current_date,
  source text not null check (source in ('page', 'ref')),
  visits integer not null default 0 check (visits >= 0),
  primary key (seller_id, day, source)
);

alter table public.seller_link_daily enable row level security;

drop policy if exists "link visits admin read" on public.seller_link_daily;
create policy "link visits admin read" on public.seller_link_daily
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "link visits seller read" on public.seller_link_daily;
create policy "link visits seller read" on public.seller_link_daily
  for select to authenticated using (public.is_seller_member(seller_id));

revoke all on public.seller_link_daily from anon, authenticated;
grant select on public.seller_link_daily to authenticated;
grant all on public.seller_link_daily to service_role;

-- Anyone may count a visit, only through this function, only for an active shop.
-- A day's counter stops at 100 000 visits per source, so a script can't inflate it without bound.
create or replace function public.log_seller_visit(_slug text, _source text)
returns void language plpgsql security definer set search_path = public as $$
declare _seller uuid;
begin
  if _source not in ('page', 'ref') then return; end if;
  select id into _seller from sellers where slug = lower(btrim(coalesce(_slug, ''))) and status = 'active';
  if _seller is null then return; end if;
  insert into seller_link_daily(seller_id, day, source, visits) values (_seller, current_date, _source, 1)
  on conflict (seller_id, day, source) do update
    set visits = least(seller_link_daily.visits + 1, 100000);
end $$;
revoke all on function public.log_seller_visit(text, text) from public;
grant execute on function public.log_seller_visit(text, text) to anon, authenticated, service_role;

-- Visits per shop over a period, for the admin (all shops) and for a shop (its own row only).
create or replace function public.seller_link_visits(_from date, _to date)
returns table(seller_id uuid, page_visits bigint, ref_visits bigint)
language sql stable security invoker set search_path = public as $$
  select d.seller_id,
         coalesce(sum(d.visits) filter (where d.source = 'page'), 0),
         coalesce(sum(d.visits) filter (where d.source = 'ref'), 0)
  from seller_link_daily d
  where d.day between coalesce(_from, '2000-01-01') and coalesce(_to, current_date)
  group by d.seller_id
$$;
revoke all on function public.seller_link_visits(date, date) from public;
grant execute on function public.seller_link_visits(date, date) to authenticated, service_role;
