-- Seller opens a shop by themselves: a signed-in person fills in the shop name and contacts on /sellers,
-- the shop is created at once as a draft and the seller cabinet opens to that account. The seller adds
-- products, stock and the shop profile without waiting. Buyers see nothing of a draft shop: its page,
-- products and looks stay hidden (seller_visible and the sellers read policy already need status 'active'),
-- and its items can't be ordered. The admin publishes the shop with one button in «Продавцы».
-- Run after db/seller-signup.sql. Safe to run again. Undo: db/seller-open-shop-rollback.sql
begin;

-- ===== draft status and a few fields =====
alter table public.sellers drop constraint if exists sellers_status_check;
alter table public.sellers add constraint sellers_status_check check (status in ('draft','active','paused'));
alter table public.sellers add column if not exists contact_name text;
alter table public.sellers drop constraint if exists sellers_contact_name_len;
alter table public.sellers add constraint sellers_contact_name_len check (contact_name is null or char_length(contact_name) <= 60);
alter table public.sellers add column if not exists published_at timestamptz;
update public.sellers set published_at = coalesce(published_at, created_at) where status <> 'draft';
create index if not exists sellers_draft_idx on public.sellers(created_at) where status = 'draft';

-- Guests may not call is_seller_member, so once a hidden shop exists the one shared read policy
-- would fail for them on that row. Guests get their own policy without it.
drop policy if exists "public active sellers read" on public.sellers;
create policy "public active sellers read" on public.sellers for select to anon using (status = 'active');
drop policy if exists "signed in sellers read" on public.sellers;
create policy "signed in sellers read" on public.sellers for select to authenticated
  using (status = 'active' or public.is_seller_member(id));

-- ===== a free slug and article prefix for a new shop name =====
create or replace function public.seller_pick_slug(_name text, out slug text, out sku_prefix text)
language plpgsql stable set search_path = public as $$
declare v_base text; v_pbase text; n int := 1;
begin
  v_base := translate(lower(coalesce(_name, '')),
    'абвгдеёжзийклмнопрстуфхцчшщыэюяўқғҳ',
    'abvgdeejziiklmnoprstufhccssyeuaoqgh');
  v_base := btrim(regexp_replace(v_base, '[^a-z0-9]+', '-', 'g'), '-');
  v_base := btrim(left(v_base, 34), '-');
  if char_length(v_base) < 2 then v_base := 'shop'; end if;
  slug := v_base;
  while exists (select 1 from sellers s where s.slug = seller_pick_slug.slug) loop
    n := n + 1; slug := v_base || '-' || n;
  end loop;
  v_pbase := left(upper(regexp_replace(v_base, '[^a-z0-9]', '', 'g')), 4);
  if char_length(v_pbase) < 2 then v_pbase := 'SH'; end if;
  sku_prefix := v_pbase; n := 1;
  while exists (select 1 from sellers s where s.sku_prefix = seller_pick_slug.sku_prefix) loop
    n := n + 1; sku_prefix := left(v_pbase, 6 - char_length(n::text)) || n;
  end loop;
end $$;
revoke all on function public.seller_pick_slug(text) from public, anon, authenticated;

-- ===== the seller opens a shop =====
create or replace function public.open_my_shop(
  _shop_name text, _contact_name text, _phone text, _instagram text, _telegram text
) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  v_uid uuid := auth.uid();
  v_shop text := btrim(coalesce(_shop_name, ''));
  v_name text := btrim(coalesce(_contact_name, ''));
  v_digits text := regexp_replace(coalesce(_phone, ''), '\D', '', 'g');
  v_ig text := public.seller_norm_instagram(_instagram);
  v_tg text := public.seller_norm_telegram(_telegram);
  v_slug text; v_prefix text; v_seller uuid;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  -- One account opens one shop; two taps at once must not make two.
  perform pg_advisory_xact_lock(hashtext('open_my_shop:' || v_uid::text));
  if exists (select 1 from seller_members where user_id = v_uid) then raise exception 'already_seller'; end if;
  if char_length(v_shop) not between 2 and 60 then raise exception 'invalid_shop_name'; end if;
  if char_length(v_name) not between 2 and 60 then raise exception 'invalid_contact_name'; end if;
  if char_length(v_digits) = 9 then v_digits := '998' || v_digits; end if;
  if char_length(v_digits) not between 9 and 15 then raise exception 'invalid_phone'; end if;
  if v_ig is not null and v_ig !~ '^[a-z0-9._]{1,30}$' then raise exception 'invalid_instagram'; end if;
  if v_tg is not null and v_tg !~ '^[A-Za-z0-9_]{3,32}$' then raise exception 'invalid_telegram'; end if;
  if v_ig is null and v_tg is null then raise exception 'need_social'; end if;
  if (select count(*) from sellers where status = 'draft' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'busy';
  end if;

  select p.slug, p.sku_prefix into v_slug, v_prefix from public.seller_pick_slug(v_shop) p;
  insert into sellers (name, slug, sku_prefix, phone, telegram, instagram, contact_name, status)
  values (v_shop, v_slug, v_prefix, '+' || v_digits,
          case when v_tg is null then null else '@' || v_tg end, v_ig, v_name, 'draft')
  returning id into v_seller;
  insert into seller_members(seller_id, user_id) values (v_seller, v_uid) on conflict do nothing;
  -- An application this account sent earlier is answered by the shop it just opened.
  update seller_applications set status = 'accepted', seller_id = v_seller
   where user_id = v_uid and seller_id is null and status in ('new','contacted');
  return v_seller;
end $$;
revoke all on function public.open_my_shop(text,text,text,text,text) from public, anon;
grant execute on function public.open_my_shop(text,text,text,text,text) to authenticated;

-- ===== admin: publish, hide again =====
create or replace function public.admin_set_seller_status(_seller uuid, _status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  if _status not in ('draft','active','paused') then raise exception 'invalid_status'; end if;
  update sellers set status = _status,
         published_at = case when _status = 'active' then coalesce(published_at, now()) else published_at end,
         updated_at = now()
   where id = _seller;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_set_seller_status(uuid, text) from public, anon;
grant execute on function public.admin_set_seller_status(uuid, text) to authenticated;

-- A shop approved from an old application is published at once, as before.
create or replace function public.admin_approve_seller_application(
  _id uuid, _commission numeric default 15, _free_until date default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  a seller_applications%rowtype;
  v_slug text; v_prefix text; v_seller uuid;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  select * into a from seller_applications where id = _id for update;
  if not found then raise exception 'not_found'; end if;
  if a.seller_id is not null then return a.seller_id; end if;
  if a.status not in ('new','contacted') then raise exception 'not_found'; end if;
  if _commission is null or _commission < 0 or _commission > 100 then raise exception 'invalid_commission'; end if;
  if a.user_id is not null and exists (select 1 from seller_members where user_id = a.user_id) then
    raise exception 'already_seller';
  end if;
  select p.slug, p.sku_prefix into v_slug, v_prefix from public.seller_pick_slug(a.shop_name) p;
  insert into sellers (name, slug, sku_prefix, phone, telegram, instagram, contact_name, status,
                       commission_percent, commission_free_until, published_at)
  values (left(a.shop_name, 60), v_slug, v_prefix, left(a.phone, 30),
          case when a.telegram is null then null else '@' || a.telegram end,
          case when a.instagram ~ '^[a-z0-9._]{1,30}$' then a.instagram end,
          left(a.contact_name, 60), 'active', _commission, _free_until, now())
  returning id into v_seller;
  if a.user_id is not null then
    insert into seller_members(seller_id, user_id) values (v_seller, a.user_id) on conflict do nothing;
  end if;
  update seller_applications set status = 'accepted', seller_id = v_seller where id = _id;
  return v_seller;
end $$;
revoke all on function public.admin_approve_seller_application(uuid, numeric, date) from public, anon;
grant execute on function public.admin_approve_seller_application(uuid, numeric, date) to authenticated;

-- ===== a hidden shop's items can't be ordered (the admin still can, for a test order) =====
create or replace function public.order_item_seller_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seller_id is null and new.product_id is not null then
    select seller_id into new.seller_id from products where id = new.product_id;
  end if;
  if new.seller_id is not null and not public.seller_visible(new.seller_id)
     and not coalesce(public.has_role(auth.uid(),'admin'), false) then
    raise exception 'out_of_stock: shop_hidden';
  end if;
  return new;
end $$;
revoke all on function public.order_item_seller_before() from public, anon, authenticated;

commit;
