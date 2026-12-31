begin;
-- Put back the guest-only /sell function.
create or replace function public.submit_seller_application(
  _shop_name text, _contact_name text, _phone text, _instagram text, _telegram text,
  _categories text[], _items_range text, _comment text, _locale text
) returns jsonb
language plpgsql security definer set search_path = public as $$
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
begin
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

  if exists (select 1 from seller_applications where phone = v_phone and created_at > now() - interval '10 minutes') then
    return jsonb_build_object('ok', true);
  end if;
  if (select count(*) from seller_applications where phone = v_phone and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many';
  end if;
  if (select count(*) from seller_applications where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'busy';
  end if;

  insert into seller_applications (shop_name, contact_name, phone, instagram, telegram, categories, items_range, comment, locale)
  values (v_shop, v_name, v_phone, v_ig, v_tg, v_cats, v_items, v_comment, v_locale);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.submit_seller_application(text,text,text,text,text,text[],text,text,text) from public;
grant execute on function public.submit_seller_application(text,text,text,text,text,text[],text,text,text) to anon, authenticated, service_role;

drop function if exists public.bot_take_seller_applications(int);
drop function if exists public.seller_update_shop(uuid,text,text,text,text,text,text,text,text);
drop function if exists public.admin_reject_seller_application(uuid, text);
drop function if exists public.admin_approve_seller_application(uuid, numeric, date);
drop function if exists public.submit_my_seller_application(text,text,text,text,text,text,text);
drop function if exists public.my_seller_application();
drop function if exists public.seller_norm_instagram(text);
drop function if exists public.seller_norm_telegram(text);
drop index if exists public.seller_applications_notify_idx;
drop index if exists public.seller_applications_user_idx;
alter table public.seller_applications drop column if exists notified_at, drop column if exists seller_id,
  drop column if exists email, drop column if exists user_id;
alter table public.sellers drop constraint if exists sellers_tg_channel_fmt, drop constraint if exists sellers_instagram_fmt,
  drop constraint if exists sellers_description_len;
alter table public.sellers drop column if exists tg_channel, drop column if exists instagram,
  drop column if exists cover, drop column if exists description;
commit;
