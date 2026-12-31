-- Seller self sign-up: a signed-in person applies, the admin approves with one button,
-- which creates the shop and opens the seller cabinet to that account. The seller then
-- fills the shop profile (description, logo, cover, Instagram, Telegram channel).
begin;

-- ===== shop profile fields =====
alter table public.sellers add column if not exists description text;
alter table public.sellers add column if not exists cover text;
alter table public.sellers add column if not exists instagram text;
alter table public.sellers add column if not exists tg_channel text;
alter table public.sellers drop constraint if exists sellers_description_len;
alter table public.sellers add constraint sellers_description_len check (description is null or char_length(description) <= 1000);
alter table public.sellers drop constraint if exists sellers_instagram_fmt;
alter table public.sellers add constraint sellers_instagram_fmt check (instagram is null or instagram ~ '^[a-z0-9._]{1,30}$');
alter table public.sellers drop constraint if exists sellers_tg_channel_fmt;
alter table public.sellers add constraint sellers_tg_channel_fmt check (tg_channel is null or tg_channel ~ '^[A-Za-z0-9_]{3,32}$');

-- ===== applications tied to an account =====
alter table public.seller_applications add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.seller_applications add column if not exists email text;
alter table public.seller_applications add column if not exists seller_id uuid references public.sellers(id) on delete set null;
alter table public.seller_applications add column if not exists notified_at timestamptz;
create index if not exists seller_applications_user_idx on public.seller_applications(user_id, created_at desc);
create index if not exists seller_applications_notify_idx on public.seller_applications(created_at) where notified_at is null;
-- Old rows (before this release) were already seen by the admin: don't send them to Telegram.
update public.seller_applications set notified_at = coalesce(notified_at, created_at) where user_id is null;

create or replace function public.seller_norm_instagram(_v text) returns text
language sql immutable set search_path = public as $$
  select nullif(lower(regexp_replace(btrim(coalesce(_v, '')), '^(https?://)?(www\.)?(instagram\.com/)?@?|[/?].*$', '', 'g')), '')
$$;
create or replace function public.seller_norm_telegram(_v text) returns text
language sql immutable set search_path = public as $$
  select nullif(regexp_replace(btrim(coalesce(_v, '')), '^(https?://)?(t\.me/)?@?|[/?].*$', '', 'g'), '')
$$;

-- The signed-in person's own application (newest), or nothing.
create or replace function public.my_seller_application() returns table(
  id uuid, status text, shop_name text, contact_name text, phone text, instagram text, telegram text,
  comment text, admin_note text, seller_id uuid, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select a.id, a.status, a.shop_name, a.contact_name, a.phone, a.instagram, a.telegram,
         a.comment, a.admin_note, a.seller_id, a.created_at
    from seller_applications a
   where a.user_id = auth.uid()
   order by a.created_at desc
   limit 1
$$;
revoke all on function public.my_seller_application() from public, anon;
grant execute on function public.my_seller_application() to authenticated;

-- Apply (or edit an open application) from a signed-in account.
create or replace function public.submit_my_seller_application(
  _shop_name text, _contact_name text, _phone text, _instagram text, _telegram text,
  _comment text, _locale text
) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_shop text := btrim(coalesce(_shop_name, ''));
  v_name text := btrim(coalesce(_contact_name, ''));
  v_digits text := regexp_replace(coalesce(_phone, ''), '\D', '', 'g');
  v_phone text;
  v_ig text := public.seller_norm_instagram(_instagram);
  v_tg text := public.seller_norm_telegram(_telegram);
  v_comment text := nullif(btrim(coalesce(_comment, '')), '');
  v_locale text := case when _locale in ('ru','uz','en') then _locale else null end;
  v_open uuid;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from seller_members where user_id = v_uid) then raise exception 'already_seller'; end if;
  if char_length(v_shop) not between 2 and 60 then raise exception 'invalid_shop_name'; end if;
  if char_length(v_name) not between 2 and 60 then raise exception 'invalid_contact_name'; end if;
  if char_length(v_digits) = 9 then v_digits := '998' || v_digits; end if;
  if char_length(v_digits) not between 9 and 15 then raise exception 'invalid_phone'; end if;
  v_phone := '+' || v_digits;
  if v_ig is not null and v_ig !~ '^[a-z0-9._]{1,30}$' then raise exception 'invalid_instagram'; end if;
  if v_tg is not null and v_tg !~ '^[A-Za-z0-9_]{3,32}$' then raise exception 'invalid_telegram'; end if;
  if v_ig is null and v_tg is null then raise exception 'need_social'; end if;
  if v_comment is not null and char_length(v_comment) > 500 then raise exception 'invalid_comment'; end if;
  select email into v_email from auth.users where id = v_uid;

  select a.id into v_open from seller_applications a
   where a.user_id = v_uid and a.status in ('new','contacted') order by a.created_at desc limit 1;
  if v_open is not null then
    update seller_applications set shop_name = v_shop, contact_name = v_name, phone = v_phone,
           instagram = v_ig, telegram = v_tg, comment = v_comment, locale = coalesce(v_locale, locale), email = v_email
     where id = v_open;
    return v_open;
  end if;
  if (select count(*) from seller_applications where user_id = v_uid and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many';
  end if;
  if (select count(*) from seller_applications where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'busy';
  end if;
  insert into seller_applications (shop_name, contact_name, phone, instagram, telegram, comment, locale, user_id, email)
  values (v_shop, v_name, v_phone, v_ig, v_tg, v_comment, v_locale, v_uid, v_email)
  returning id into v_open;
  return v_open;
end $$;
revoke all on function public.submit_my_seller_application(text,text,text,text,text,text,text) from public, anon;
grant execute on function public.submit_my_seller_application(text,text,text,text,text,text,text) to authenticated;

-- Admin: approve. Creates the shop from the application, links the applicant's account.
create or replace function public.admin_approve_seller_application(
  _id uuid, _commission numeric default 15, _free_until date default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  a seller_applications%rowtype;
  v_base text; v_slug text; v_pbase text; v_prefix text; v_seller uuid; n int := 1;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  select * into a from seller_applications where id = _id for update;
  if not found then raise exception 'not_found'; end if;
  if a.seller_id is not null then return a.seller_id; end if;
  if a.status not in ('new','contacted') then raise exception 'not_found'; end if;
  if _commission is null or _commission < 0 or _commission > 100 then raise exception 'invalid_commission'; end if;

  v_base := translate(lower(a.shop_name),
    'абвгдеёжзийклмнопрстуфхцчшщыэюяўқғҳ',
    'abvgdeejziiklmnoprstufhccssyeuaoqgh');
  v_base := btrim(regexp_replace(v_base, '[^a-z0-9]+', '-', 'g'), '-');
  v_base := left(v_base, 34);
  if char_length(v_base) < 2 then v_base := 'shop'; end if;
  v_slug := v_base;
  while exists (select 1 from sellers where slug = v_slug) loop
    n := n + 1; v_slug := v_base || '-' || n;
  end loop;

  v_pbase := left(upper(regexp_replace(v_base, '[^a-z0-9]', '', 'g')), 4);
  if char_length(v_pbase) < 2 then v_pbase := 'SH'; end if;
  v_prefix := v_pbase; n := 1;
  while exists (select 1 from sellers where sku_prefix = v_prefix) loop
    n := n + 1; v_prefix := left(v_pbase, 6 - char_length(n::text)) || n;
  end loop;

  insert into sellers (name, slug, sku_prefix, phone, telegram, instagram, status, commission_percent, commission_free_until)
  values (left(a.shop_name, 60), v_slug, v_prefix, left(a.phone, 30),
          case when a.telegram is null then null else '@' || a.telegram end,
          case when a.instagram ~ '^[a-z0-9._]{1,30}$' then a.instagram end,
          'active', _commission, _free_until)
  returning id into v_seller;
  if a.user_id is not null then
    insert into seller_members(seller_id, user_id) values (v_seller, a.user_id) on conflict do nothing;
  end if;
  update seller_applications set status = 'accepted', seller_id = v_seller where id = _id;
  return v_seller;
end $$;
revoke all on function public.admin_approve_seller_application(uuid, numeric, date) from public, anon;
grant execute on function public.admin_approve_seller_application(uuid, numeric, date) to authenticated;

create or replace function public.admin_reject_seller_application(_id uuid, _note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  update seller_applications set status = 'rejected',
         admin_note = nullif(left(btrim(coalesce(_note, '')), 500), '')
   where id = _id and seller_id is null;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_reject_seller_application(uuid, text) from public, anon;
grant execute on function public.admin_reject_seller_application(uuid, text) to authenticated;

-- Seller: full shop profile.
create or replace function public.seller_update_shop(
  _seller uuid, _name text, _logo text, _cover text, _phone text, _telegram text,
  _instagram text, _tg_channel text, _description text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_ig text := public.seller_norm_instagram(_instagram);
  v_ch text := public.seller_norm_telegram(_tg_channel);
  v_desc text := nullif(btrim(coalesce(_description, '')), '');
begin
  if not public.is_seller_member(_seller) then raise exception 'forbidden'; end if;
  if char_length(btrim(coalesce(_name, ''))) not between 2 and 60 then raise exception 'invalid_shop_name'; end if;
  if v_ig is not null and v_ig !~ '^[a-z0-9._]{1,30}$' then raise exception 'invalid_instagram'; end if;
  if v_ch is not null and v_ch !~ '^[A-Za-z0-9_]{3,32}$' then raise exception 'invalid_telegram'; end if;
  if v_desc is not null and char_length(v_desc) > 1000 then raise exception 'invalid_description'; end if;
  update sellers set name = btrim(_name),
         logo = nullif(btrim(coalesce(_logo,'')),''), cover = nullif(btrim(coalesce(_cover,'')),''),
         phone = nullif(left(btrim(coalesce(_phone,'')), 30),''), telegram = nullif(left(btrim(coalesce(_telegram,'')), 60),''),
         instagram = v_ig, tg_channel = v_ch, description = v_desc
   where id = _seller;
end $$;
revoke all on function public.seller_update_shop(uuid,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.seller_update_shop(uuid,text,text,text,text,text,text,text,text) to authenticated;

-- The /sell form: same as before for guests; a signed-in applicant's row is tied to the account,
-- and an open application of that account is updated, not duplicated.
create or replace function public.submit_seller_application(
  _shop_name text, _contact_name text, _phone text, _instagram text, _telegram text,
  _categories text[], _items_range text, _comment text, _locale text
) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare
  v_shop text := btrim(coalesce(_shop_name, ''));
  v_name text := btrim(coalesce(_contact_name, ''));
  v_digits text := regexp_replace(coalesce(_phone, ''), '\D', '', 'g');
  v_phone text;
  v_ig text := nullif(lower(regexp_replace(btrim(coalesce(_instagram, '')),
                 '^(https?://)?(www\.)?(instagram\.com/)?@?|[/?].*$', '', 'g')), '');
  v_tg text := nullif(regexp_replace(btrim(coalesce(_telegram, '')),
                 '^(https?://)?(t\.me/)?@?|[/?].*$', '', 'g'), '');
  v_cats text[] := coalesce(_categories, '{}');
  v_items text := nullif(btrim(coalesce(_items_range, '')), '');
  v_comment text := nullif(btrim(coalesce(_comment, '')), '');
  v_locale text := case when _locale in ('ru','uz','en') then _locale else null end;
  v_uid uuid := auth.uid();
  v_email text;
  v_open uuid;
begin
  if v_uid is not null and exists (select 1 from seller_members where user_id = v_uid) then raise exception 'already_seller'; end if;
  if char_length(v_shop) not between 2 and 60 then raise exception 'invalid_shop_name'; end if;
  if char_length(v_name) not between 2 and 60 then raise exception 'invalid_contact_name'; end if;
  if char_length(v_digits) = 9 then v_digits := '998' || v_digits; end if;
  if char_length(v_digits) not between 9 and 15 then raise exception 'invalid_phone'; end if;
  v_phone := '+' || v_digits;
  if v_ig is null or v_ig !~ '^[a-z0-9._]{1,30}$' then raise exception 'invalid_instagram'; end if;
  if v_tg is not null and v_tg !~ '^[A-Za-z0-9_]{3,32}$' then raise exception 'invalid_telegram'; end if;
  if cardinality(v_cats) > 6 or exists (select 1 from unnest(v_cats) c where char_length(c) not between 1 and 30) then
    raise exception 'invalid_categories';
  end if;
  if v_items is not null and v_items not in ('lt20','20-100','gt100') then raise exception 'invalid_items_range'; end if;
  if v_comment is not null and char_length(v_comment) > 500 then raise exception 'invalid_comment'; end if;

  if v_uid is not null then
    select email into v_email from auth.users where id = v_uid;
    select a.id into v_open from seller_applications a
     where a.user_id = v_uid and a.status in ('new','contacted') order by a.created_at desc limit 1;
    if v_open is not null then
      update seller_applications set shop_name = v_shop, contact_name = v_name, phone = v_phone, instagram = v_ig,
             telegram = v_tg, categories = v_cats, items_range = v_items, comment = v_comment,
             locale = coalesce(v_locale, locale), email = v_email
       where id = v_open;
      return jsonb_build_object('ok', true, 'account', true);
    end if;
  end if;
  if exists (select 1 from seller_applications where phone = v_phone and created_at > now() - interval '10 minutes') then
    return jsonb_build_object('ok', true);
  end if;
  if (select count(*) from seller_applications where phone = v_phone and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many';
  end if;
  if (select count(*) from seller_applications where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'busy';
  end if;

  insert into seller_applications (shop_name, contact_name, phone, instagram, telegram, categories, items_range, comment, locale, user_id, email)
  values (v_shop, v_name, v_phone, v_ig, v_tg, v_cats, v_items, v_comment, v_locale, v_uid, v_email);
  return jsonb_build_object('ok', true, 'account', v_uid is not null);
end $$;
revoke all on function public.submit_seller_application(text,text,text,text,text,text[],text,text,text) from public;
grant execute on function public.submit_seller_application(text,text,text,text,text,text[],text,text,text) to anon, authenticated, service_role;

-- Bot: new applications for the admin chat, each sent once.
create or replace function public.bot_take_seller_applications(_limit int default 20) returns table(
  id uuid, shop_name text, contact_name text, phone text, email text, instagram text, telegram text,
  comment text, created_at timestamptz
)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select a.id from seller_applications a
     where a.notified_at is null and a.status = 'new'
     order by a.created_at limit greatest(1, least(coalesce(_limit, 20), 50))
     for update skip locked
  ), done as (
    update seller_applications s set notified_at = now() from picked p where s.id = p.id
    returning s.id, s.shop_name, s.contact_name, s.phone, s.email, s.instagram, s.telegram, s.comment, s.created_at
  )
  select * from done order by done.created_at;
end $$;
revoke all on function public.bot_take_seller_applications(int) from public, anon, authenticated;
grant execute on function public.bot_take_seller_applications(int) to service_role;

commit;
