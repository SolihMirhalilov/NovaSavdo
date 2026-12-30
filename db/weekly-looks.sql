-- «Образы недели»: ready looks the admin picks for the home page (vision doc, MVP 1).
-- Each look is an ordered list of products (with an optional colour); the shop shows it as one
-- flat-lay with a «Собрать этот образ» button that opens the builder with these items.
--
-- items: jsonb array of {"productId": uuid, "color": text|null}, at most 8.
-- Anyone reads active looks; only admins see inactive ones and write.
-- Safe to run twice. Rollback: db/weekly-looks-rollback.sql.

create table if not exists public.weekly_looks (
  id uuid primary key default gen_random_uuid(),
  title_ru text not null check (char_length(btrim(title_ru)) between 1 and 80),
  title_uz text check (title_uz is null or char_length(title_uz) <= 80),
  title_en text check (title_en is null or char_length(title_en) <= 80),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 8),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists weekly_looks_order on public.weekly_looks (is_active, sort_order, created_at desc);

alter table public.weekly_looks enable row level security;

drop policy if exists "weekly looks public read" on public.weekly_looks;
create policy "weekly looks public read" on public.weekly_looks
  for select to anon, authenticated using (is_active);

drop policy if exists "weekly looks admin read" on public.weekly_looks;
create policy "weekly looks admin read" on public.weekly_looks
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "weekly looks admin write" on public.weekly_looks;
create policy "weekly looks admin write" on public.weekly_looks
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

grant select on public.weekly_looks to anon, authenticated;
grant insert, update, delete on public.weekly_looks to authenticated;
grant all on public.weekly_looks to service_role;

drop trigger if exists weekly_looks_touch on public.weekly_looks;
create trigger weekly_looks_touch before update on public.weekly_looks
  for each row execute function public.touch_updated_at();
