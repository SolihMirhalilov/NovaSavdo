-- Nuqta: applications from shops that want to sell on Nuqta (page /sell). Run once in the Supabase SQL Editor; safe to run again.
--  * New table seller_applications. Only admins read and change it.
--  * Shoppers' browsers never write to the table directly: the page calls submit_seller_application(),
--    which checks every field and limits repeats (the same phone, and the whole site per hour).
--  * Does not depend on db/sellers.sql: the page can go live before or after the seller cabinet.
-- Undo: db/seller-applications-rollback.sql
begin;

create table if not exists public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  shop_name text not null check (char_length(shop_name) between 2 and 60),
  contact_name text not null check (char_length(contact_name) between 2 and 60),
  phone text not null check (phone ~ '^\+[0-9]{9,15}$'),
  instagram text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  telegram text check (telegram is null or telegram ~ '^[A-Za-z0-9_]{3,32}$'),
  categories text[] not null default '{}' check (cardinality(categories) <= 6),
  items_range text check (items_range is null or items_range in ('lt20','20-100','gt100')),
  comment text check (comment is null or char_length(comment) <= 500),
  locale text check (locale is null or locale in ('ru','uz','en')),
  status text not null default 'new' check (status in ('new','contacted','accepted','rejected')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists seller_applications_created_idx on public.seller_applications(created_at desc);
create index if not exists seller_applications_phone_idx on public.seller_applications(phone, created_at desc);

drop trigger if exists seller_applications_touch on public.seller_applications;
create trigger seller_applications_touch before update on public.seller_applications
  for each row execute function public.touch_updated_at();

revoke all on public.seller_applications from anon;
grant select, update, delete on public.seller_applications to authenticated;
grant all on public.seller_applications to service_role;
alter table public.seller_applications enable row level security;
drop policy if exists "admin seller applications" on public.seller_applications;
create policy "admin seller applications" on public.seller_applications for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- The page sends the form here. Returns {"ok":true}; raises invalid_* for a bad field,
-- too_many when the same phone sent 3 applications in a day, busy when the site got 60 in an hour.
-- The same phone again within 10 minutes (a double tap) is accepted without a second row.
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

commit;
