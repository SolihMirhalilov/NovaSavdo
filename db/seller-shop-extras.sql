-- Seller shops, part 2: Telegram alerts (new shop to the admin chat, published or hidden to the
-- shop's own chat), a reason when a shop is hidden, shop readiness, and the store name in the footer.
-- Needs db/seller-open-shop.sql. Safe to run again. Rollback: db/seller-shop-extras-rollback.sql.

begin;

alter table public.sellers add column if not exists status_note text;
alter table public.sellers add column if not exists status_changed_at timestamptz;
alter table public.sellers add column if not exists status_notified_at timestamptz;
alter table public.sellers add column if not exists admin_notified_at timestamptz;

-- Shops that exist already were seen by the admin and need no alert.
update public.sellers set admin_notified_at = coalesce(admin_notified_at, now())
 where admin_notified_at is null;

-- ===== the admin publishes or hides a shop, hidden with a reason the seller sees =====
drop function if exists public.admin_set_seller_status(uuid, text);
create or replace function public.admin_set_seller_status(_seller uuid, _status text, _note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_old text;
  v_note text := nullif(left(btrim(coalesce(_note, '')), 300), '');
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  if _status not in ('draft','active','paused') then raise exception 'invalid_status'; end if;
  select status into v_old from sellers where id = _seller for update;
  if not found then raise exception 'not_found'; end if;
  update sellers set status = _status,
         status_note = case when _status = 'paused' then v_note else null end,
         published_at = case when _status = 'active' then coalesce(published_at, now()) else published_at end,
         status_changed_at = case when _status is distinct from v_old then now() else status_changed_at end,
         updated_at = now()
   where id = _seller;
end $$;
revoke all on function public.admin_set_seller_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_seller_status(uuid, text, text) to authenticated;

-- ===== how ready a shop is to be published (for its members and the admin) =====
create or replace function public.shop_readiness(_sellers uuid[])
returns table(seller_id uuid, products int, active_products int, with_photo int, in_stock int,
              has_logo boolean, has_description boolean, has_phone boolean, telegram_linked boolean)
language sql stable security definer set search_path = public as $$
  select s.id,
         (select count(*)::int from products p where p.seller_id = s.id),
         (select count(*)::int from products p where p.seller_id = s.id and p.is_active),
         (select count(*)::int from products p where p.seller_id = s.id and p.is_active
             and exists (select 1 from product_images i where i.product_id = p.id)),
         (select count(*)::int from products p where p.seller_id = s.id and p.is_active
             and exists (select 1 from inventory v where v.product_id = p.id and v.quantity > 0)),
         coalesce(btrim(s.logo), '') <> '',
         length(btrim(coalesce(s.description, ''))) >= 20,
         coalesce(btrim(s.phone), '') <> '',
         exists (select 1 from seller_telegram t where t.seller_id = s.id)
    from sellers s
   where s.id = any(coalesce(_sellers, '{}'))
     and (public.has_role(auth.uid(),'admin')
          or exists (select 1 from seller_members m where m.seller_id = s.id and m.user_id = auth.uid()))
$$;
revoke all on function public.shop_readiness(uuid[]) from public, anon;
grant execute on function public.shop_readiness(uuid[]) to authenticated;

-- ===== bot: a newly opened shop, once, for the admin chat =====
drop function if exists public.bot_take_new_shops(int);
create or replace function public.bot_take_new_shops(_limit int default 20)
returns table(id uuid, name text, slug text, contact_name text, phone text, email text, instagram text,
              telegram text, created_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  return query
  with picked as (
    select s.id from sellers s
     where s.admin_notified_at is null and s.status = 'draft'
       and s.created_at > now() - interval '2 days'
     order by s.created_at limit greatest(1, least(coalesce(_limit, 20), 50))
     for update skip locked
  ), done as (
    update sellers s set admin_notified_at = now() from picked p where s.id = p.id
    returning s.id, s.name, s.slug, s.contact_name, s.phone, s.instagram, s.telegram, s.created_at
  )
  select d.id, d.name, d.slug, d.contact_name, d.phone,
         (select u.email::text from seller_members m join auth.users u on u.id = m.user_id
           where m.seller_id = d.id order by m.created_at limit 1),
         d.instagram, d.telegram, d.created_at
    from done d order by d.created_at;
end $$;
revoke all on function public.bot_take_new_shops(int) from public, anon, authenticated;
grant execute on function public.bot_take_new_shops(int) to service_role;

-- ===== bot: a shop published or hidden, once, for the shop's own Telegram chat =====
create or replace function public.bot_take_shop_status(_limit int default 20)
returns table(seller_id uuid, chat_id bigint, name text, slug text, status text, note text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select s.id from sellers s join seller_telegram t on t.seller_id = s.id
     where s.status in ('active','paused')
       and s.status_changed_at > now() - interval '2 days'
       and (s.status_notified_at is null or s.status_notified_at < s.status_changed_at)
     order by s.status_changed_at limit greatest(1, least(coalesce(_limit, 20), 50))
     for update of s skip locked
  ), done as (
    update sellers s set status_notified_at = now() from picked p where s.id = p.id
    returning s.id, s.name, s.slug, s.status, s.status_note
  )
  select d.id, t.chat_id, d.name, d.slug, d.status, d.status_note
    from done d join seller_telegram t on t.seller_id = d.id;
end $$;
revoke all on function public.bot_take_shop_status(int) from public, anon, authenticated;
grant execute on function public.bot_take_shop_status(int) to service_role;

-- ===== the footer shows the brand, not the old name =====
update public.store_settings set store_name = 'Nuqta' where id = 1 and store_name = 'Nova Savdo';

commit;
