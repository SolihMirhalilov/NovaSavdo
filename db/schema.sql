-- NovaSavdo: full schema for a fresh Supabase project. Run once in SQL Editor.
begin;

-- ===== drizzle/migrations/0000_nova_core_schema.sql =====
create type public.app_role as enum ('admin','customer');
create type public.order_status as enum ('new','confirmed','shipped','delivered','cancelled');

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path=public as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text, address text,
  preferred_locale text not null default 'uz' check (preferred_locale in ('uz','ru','en')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null, unique(user_id, role)
);
grant select, insert, update on public.profiles to authenticated; grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

create policy "own profile read" on public.profiles for select to authenticated using (auth.uid()=id or public.has_role(auth.uid(),'admin'));
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid()=id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
create policy "own roles read" on public.user_roles for select to authenticated using (auth.uid()=user_id or public.has_role(auth.uid(),'admin'));
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  if not exists (select 1 from public.user_roles where role='admin') then
    insert into public.user_roles(user_id, role) values (new.id,'admin');
  end if;
  insert into public.user_roles(user_id, role) values (new.id,'customer') on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_uz text not null, name_ru text not null, name_en text not null,
  parent_id uuid references public.categories(id) on delete cascade,
  icon text not null default 'Package', image text,
  sort_order int not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.categories(parent_id);
create table public.brands (
  id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique, logo text,
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique, sku text not null unique, barcode text unique,
  name_ru text not null, name_uz text, name_en text,
  description_ru text not null default '', description_uz text, description_en text,
  brand_id uuid references public.brands(id) on delete set null,
  category_id uuid not null references public.categories(id) on delete restrict,
  price numeric(14,0) not null check (price >= 0),
  old_price numeric(14,0) check (old_price is null or old_price >= 0),
  specs jsonb not null default '{}'::jsonb,
  sizes text[] not null default '{}', colors text[] not null default '{}',
  popularity int not null default 0, is_featured boolean not null default false, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.products(category_id); create index on public.products(brand_id); create index on public.products(created_at desc);
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null, sort_order int not null default 0, created_at timestamptz not null default now()
);
create index on public.product_images(product_id);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique, size text, color text, price numeric(14,0) check (price >= 0), stock int not null default 0 check (stock >= 0),
  created_at timestamptz not null default now()
);
create index on public.product_variants(product_id);
create table public.inventory (
  product_id uuid primary key references public.products(id) on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now()
);
create table public.home_widgets (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('hero_banner','promo_banner','flash_sale','discounted','popular','new_arrivals','featured','category_grid','category_carousel','custom_collection','countdown','info_banner')),
  title_uz text, title_ru text not null default '', title_en text,
  subtitle_uz text, subtitle_ru text, subtitle_en text,
  image text, link text, ends_at timestamptz, product_ids uuid[] not null default '{}', item_limit int not null default 10,
  is_enabled boolean not null default true, is_published boolean not null default true, sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.promotions (
  id uuid primary key default gen_random_uuid(), name text not null,
  discount_percent int not null check (discount_percent between 1 and 95),
  category_id uuid references public.categories(id) on delete set null,
  starts_at date not null, ends_at date not null, is_active boolean not null default true,
  created_at timestamptz not null default now(), check (ends_at >= starts_at)
);
create table public.store_settings (
  id int primary key check (id = 1), store_name text not null, phone text not null, address text not null,
  working_hours text not null, default_locale text not null default 'uz', updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(), phone text not null unique, name text not null, address text,
  user_id uuid, orders_count int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create sequence public.order_number_seq start 1001;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint not null unique default nextval('public.order_number_seq'),
  customer_id uuid references public.customers(id) on delete set null,
  user_id uuid,
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  phone text not null check (phone ~ '^\+998[0-9]{9}$'),
  address text check (address is null or char_length(address) <= 300),
  comment text check (comment is null or char_length(comment) <= 500),
  total numeric(14,0) not null check (total >= 0),
  status public.order_status not null default 'new',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.orders(created_at desc); create index on public.orders(user_id); create index on public.orders(phone);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null, price numeric(14,0) not null check (price >= 0), quantity int not null check (quantity between 1 and 999),
  size text, color text
);
create index on public.order_items(order_id);

create table public.search_history (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, query text not null check (char_length(query) <= 100),
  created_at timestamptz not null default now()
);
create index on public.search_history(user_id, created_at desc);
create table public.popular_searches (
  query text primary key check (char_length(query) <= 100), hits int not null default 1, updated_at timestamptz not null default now()
);

grant select on public.categories, public.brands, public.products, public.product_images, public.product_variants, public.inventory, public.home_widgets, public.promotions, public.store_settings, public.popular_searches to anon, authenticated;
grant insert, update, delete on public.categories, public.brands, public.products, public.product_images, public.product_variants, public.inventory, public.home_widgets, public.promotions, public.store_settings, public.popular_searches to authenticated;
grant select, update, delete on public.orders, public.order_items, public.customers to authenticated;
grant select, insert, delete on public.search_history to authenticated;
grant all on public.categories, public.brands, public.products, public.product_images, public.product_variants, public.inventory, public.home_widgets, public.promotions, public.store_settings, public.customers, public.orders, public.order_items, public.search_history, public.popular_searches to service_role;
grant usage on sequence public.order_number_seq to service_role;

do $$ declare t text; begin
  foreach t in array array['categories','brands','products','product_images','product_variants','inventory','home_widgets','promotions','store_settings','popular_searches','customers','orders','order_items','search_history'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  foreach t in array array['categories','brands','products','product_images','product_variants','inventory','home_widgets','promotions','store_settings','popular_searches'] loop
    execute format('create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin write" on public.%I for all to authenticated using (public.has_role(auth.uid(),''admin'')) with check (public.has_role(auth.uid(),''admin''))', t);
  end loop;
  foreach t in array array['customers','orders','order_items'] loop
    execute format('create policy "admin manage" on public.%I for all to authenticated using (public.has_role(auth.uid(),''admin'')) with check (public.has_role(auth.uid(),''admin''))', t);
  end loop;
  foreach t in array array['categories','products','home_widgets','customers','orders'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
end $$;
create policy "own orders read" on public.orders for select to authenticated using (user_id = auth.uid());
create policy "own order items read" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "own history" on public.search_history for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Server-side order placement: prices and stock come from the database, never the browser.
create or replace function public.place_order(_name text, _phone text, _address text, _comment text, _items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _cust uuid; _order uuid; _num bigint; _total numeric := 0; it jsonb; p record; _qty int;
begin
  _name := btrim(coalesce(_name,'')); _phone := btrim(coalesce(_phone,''));
  if char_length(_name) < 2 or char_length(_name) > 80 then raise exception 'invalid_name'; end if;
  if _phone !~ '^\+998[0-9]{9}$' then raise exception 'invalid_phone'; end if;
  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 or jsonb_array_length(_items) > 50 then raise exception 'empty_cart'; end if;
  _address := nullif(left(btrim(coalesce(_address,'')),300),''); _comment := nullif(left(btrim(coalesce(_comment,'')),500),'');

  insert into customers(phone,name,address,user_id) values (_phone,_name,_address,auth.uid())
  on conflict (phone) do update set name=excluded.name, address=coalesce(excluded.address,customers.address), orders_count=customers.orders_count+1, user_id=coalesce(customers.user_id, excluded.user_id)
  returning id into _cust;
  insert into orders(customer_id,user_id,customer_name,phone,address,comment,total) values (_cust,auth.uid(),_name,_phone,_address,_comment,0)
  returning id, number into _order, _num;

  for it in select * from jsonb_array_elements(_items) loop
    _qty := (it->>'quantity')::int;
    if _qty is null or _qty < 1 or _qty > 999 then raise exception 'invalid_quantity'; end if;
    select pr.id, pr.name_ru, pr.price, i.quantity as stock into p
      from products pr join inventory i on i.product_id = pr.id
      where pr.id = (it->>'productId')::uuid and pr.is_active for update of i;
    if not found then raise exception 'product_unavailable'; end if;
    if p.stock < _qty then raise exception 'out_of_stock:%', p.name_ru; end if;
    update inventory set quantity = quantity - _qty, updated_at = now() where product_id = p.id;
    update products set popularity = popularity + _qty where id = p.id;
    insert into order_items(order_id,product_id,name,price,quantity,size,color)
      values (_order,p.id,p.name_ru,p.price,_qty,left(it->>'size',30),left(it->>'color',30));
    _total := _total + p.price * _qty;
  end loop;
  update orders set total=_total where id=_order;
  return jsonb_build_object('id',_order,'number',_num,'total',_total);
end $$;
revoke all on function public.place_order(text,text,text,text,jsonb) from public;
grant execute on function public.place_order(text,text,text,text,jsonb) to anon, authenticated;

create or replace function public.log_search(_q text) returns void language plpgsql security definer set search_path=public as $$
begin
  _q := lower(left(btrim(coalesce(_q,'')),100));
  if _q = '' then return; end if;
  insert into popular_searches(query,hits) values (_q,1) on conflict (query) do update set hits=popular_searches.hits+1, updated_at=now();
  if auth.uid() is not null then insert into search_history(user_id,query) values (auth.uid(),_q); end if;
end $$;
revoke all on function public.log_search(text) from public;
grant execute on function public.log_search(text) to anon, authenticated;

create policy "public read media" on storage.objects for select using (bucket_id in ('product-images','category-images','banners'));
create policy "admin upload media" on storage.objects for insert to authenticated with check (bucket_id in ('product-images','category-images','banners') and public.has_role(auth.uid(),'admin'));
create policy "admin update media" on storage.objects for update to authenticated using (bucket_id in ('product-images','category-images','banners') and public.has_role(auth.uid(),'admin'));
create policy "admin delete media" on storage.objects for delete to authenticated using (bucket_id in ('product-images','category-images','banners') and public.has_role(auth.uid(),'admin'));

insert into public.categories(slug,name_ru,name_uz,name_en,icon,sort_order) values
('men','Мужские товары','Erkaklar uchun','Men','Shirt',1),('women','Женские товары','Ayollar uchun','Women','Sparkles',2),('home','Для дома','Uy uchun','Home','Sofa',3),('kids','Для детей','Bolalar uchun','Kids','Baby',4),('tech-accessories','Аксессуары для техники','Texnika aksessuarlari','Tech accessories','Headphones',5),('men-accessories','Аксессуары для мужчин','Erkaklar aksessuarlari','Men''s accessories','Watch',6),('entertainment','Развлечения','Ko''ngilochar','Entertainment','Gamepad2',7);
insert into public.categories(slug,name_ru,name_uz,name_en,icon,sort_order,parent_id) select s,r,u,e,i,o,(select id from public.categories c where c.slug=p) from (values
('men-shirts','Рубашки','Ko''ylaklar','Shirts','Shirt',1,'men'),('men-shoes','Обувь','Poyabzal','Shoes','Footprints',2,'men'),('women-dresses','Платья','Ko''ylaklar','Dresses','Sparkles',1,'women'),('women-bags','Сумки','Sumkalar','Bags','ShoppingBag',2,'women'),('kitchen','Кухня','Oshxona','Kitchen','CookingPot',1,'home'),('chargers','Зарядные устройства','Quvvatlagichlar','Chargers','BatteryCharging',1,'tech-accessories'),('audio','Наушники и аудио','Quloqchinlar va audio','Headphones & audio','Headphones',2,'tech-accessories')) v(s,r,u,e,i,o,p);
insert into public.brands(name,slug) values ('Nova Basic','nova-basic'),('UrbanStep','urbanstep'),('StreetLab','streetlab'),('Lumi','lumi'),('Samarkand Silk','samarkand-silk'),('HomePro','homepro'),('Soft Home','soft-home'),('BrickBox','brickbox'),('SmartKid','smartkid'),('VoltX','voltx'),('SoundMax','soundmax'),('CaseLab','caselab'),('Tempus','tempus'),('SunWay','sunway'),('PlayTime','playtime');
create temporary table _seed(slug text,sku text,bc text,name text,brand text,cat text,price numeric,old numeric,sizes text[],colors text[],pop int,feat boolean,created timestamptz,stock int) on commit drop;
insert into _seed values ('classic-oxford-shirt','NV-10001','4780000000137','Рубашка Oxford классическая','Nova Basic','men-shirts',189000,249000,array['S','M','L','XL'],array['Белый','Голубой'],0,false,'2026-10-01',24),
('leather-sneakers','NV-10002','4780000000274','Кроссовки кожаные городские','UrbanStep','men-shoes',459000,590000,array['40','41','42','43','44'],array['Белый','Чёрный'],37,true,'2026-10-02',12),
('men-chino-pants','NV-10003','4780000000411','Брюки чинос мужские','Nova Basic','men',229000,null,array['30','32','34','36'],array['Бежевый','Синий'],74,false,'2026-10-03',30),
('men-hoodie','NV-10004','4780000000548','Худи оверсайз хлопковое','StreetLab','men',279000,349000,array['M','L','XL'],array['Серый','Чёрный'],11,false,'2026-10-04',0),
('summer-midi-dress','NV-10005','4780000000685','Платье миди летнее','Lumi','women-dresses',319000,420000,array['XS','S','M','L'],array['Розовый','Белый'],48,true,'2026-10-05',18),
('women-tote-bag','NV-10006','4780000000822','Сумка-шоппер из экокожи','Lumi','women-bags',259000,null,array[]::text[],array['Коричневый','Чёрный'],85,false,'2026-10-06',15),
('silk-scarf','NV-10007','4780000000959','Платок шёлковый с принтом','Samarkand Silk','women',149000,199000,array[]::text[],array['Синий','Бордовый'],22,false,'2026-10-07',40),
('women-cardigan','NV-10008','4780000001096','Кардиган вязаный','Lumi','women',289000,null,array['S','M','L'],array['Молочный'],59,false,'2026-10-08',9),
('ceramic-cookware-set','NV-10009','4780000001233','Набор посуды керамический, 7 предметов','HomePro','kitchen',899000,1190000,array[]::text[],array['Серый','Красный'],96,true,'2026-10-09',7),
('cotton-bedding-set','NV-10010','4780000001370','Комплект постельного белья, евро','Soft Home','home',399000,520000,array['1.5','2','Евро'],array['Белый','Голубой'],33,false,'2026-10-10',20),
('electric-kettle','NV-10011','4780000001507','Электрочайник стеклянный 1.7 л','HomePro','kitchen',219000,279000,array[]::text[],array['Прозрачный'],70,false,'2026-10-11',33),
('aroma-candle','NV-10012','4780000001644','Свеча ароматическая «Чайхана»','Soft Home','home',79000,null,array[]::text[],array[]::text[],7,false,'2026-10-12',60),
('kids-constructor','NV-10013','4780000001781','Конструктор «Город» 520 деталей','BrickBox','kids',349000,429000,array[]::text[],array[]::text[],44,true,'2026-10-13',14),
('kids-backpack','NV-10014','4780000001918','Рюкзак школьный ортопедический','SmartKid','kids',299000,null,array[]::text[],array['Синий','Розовый'],81,false,'2026-10-14',25),
('baby-bodysuit-set','NV-10015','4780000002055','Набор боди для малышей, 3 шт','SmartKid','kids',129000,159000,array['56','62','68','74'],array['Белый'],18,false,'2026-10-15',50),
('fast-charger-65w','NV-10016','4780000002192','Зарядное устройство GaN 65W','VoltX','chargers',249000,329000,array[]::text[],array['Белый','Чёрный'],55,true,'2026-10-16',45),
('wireless-earbuds','NV-10017','4780000002329','Беспроводные наушники Pro ANC','SoundMax','audio',549000,790000,array[]::text[],array['Белый','Чёрный'],92,true,'2026-10-17',22),
('powerbank-20000','NV-10018','4780000002466','Повербанк 20000 мАч','VoltX','chargers',289000,null,array[]::text[],array['Чёрный'],29,false,'2026-10-18',3),
('phone-case-magsafe','NV-10019','4780000002603','Чехол для смартфона с MagSafe','CaseLab','tech-accessories',99000,139000,array[]::text[],array['Прозрачный','Синий'],66,false,'2026-10-19',80),
('mens-watch-steel','NV-10020','4780000002740','Часы мужские, сталь','Tempus','men-accessories',749000,990000,array[]::text[],array['Серебро','Чёрный'],3,true,'2026-10-20',6),
('leather-wallet','NV-10021','4780000002877','Кошелёк из натуральной кожи','Tempus','men-accessories',189000,null,array[]::text[],array['Коричневый','Чёрный'],40,false,'2026-10-21',28),
('sunglasses-polar','NV-10022','4780000003014','Очки солнцезащитные поляризационные','SunWay','men-accessories',159000,219000,array[]::text[],array['Чёрный'],77,false,'2026-10-22',35),
('board-game-family','NV-10023','4780000003151','Настольная игра для всей семьи','PlayTime','entertainment',179000,229000,array[]::text[],array[]::text[],14,false,'2026-10-23',19),
('gamepad-wireless','NV-10024','4780000003288','Геймпад беспроводной для ПК и смартфона','SoundMax','entertainment',329000,null,array[]::text[],array['Чёрный','Белый'],51,false,'2026-10-24',11);
insert into public.products(slug,sku,barcode,name_ru,brand_id,category_id,price,old_price,sizes,colors,popularity,is_featured,created_at,description_ru,specs)
select s.slug,s.sku,s.bc,s.name,b.id,c.id,s.price,s.old,s.sizes,s.colors,s.pop,s.feat,s.created,
  s.name||' от бренда '||b.name||'. Качественные материалы и доставка по всему Узбекистану.',
  jsonb_build_object('Бренд',b.name,'Гарантия','14 дней на возврат')
from _seed s join public.brands b on b.name=s.brand join public.categories c on c.slug=s.cat;
insert into public.inventory(product_id,quantity) select p.id, s.stock from public.products p join _seed s on s.slug=p.slug;
insert into public.product_images(product_id,url,sort_order) select p.id, 'https://picsum.photos/seed/'||p.slug||'-'||n||'/800/800', n-1 from public.products p, generate_series(1,3) n;
insert into public.home_widgets(type,title_ru,title_uz,title_en,subtitle_ru,subtitle_uz,subtitle_en,image,link,ends_at,sort_order) values
('hero_banner','Всё, что нужно — в одном месте','Kerakli hamma narsa — bir joyda','Everything you need in one place','Заказывайте онлайн, мы перезвоним и привезём','Onlayn buyurtma bering, biz qo''ng''iroq qilib yetkazamiz','Order online, we call you back and deliver','https://picsum.photos/seed/nova-hero/1600/600','/catalog',null,1),
('category_grid','Категории','Kategoriyalar','Categories',null,null,null,null,null,null,2),
('flash_sale','Горячие скидки дня','Kunning qaynoq chegirmalari','Hot deals of the day',null,null,null,null,null,'2026-12-31',3),
('promo_banner','Аксессуары для техники до −30%','Texnika aksessuarlari −30% gacha','Tech accessories up to −30%','Зарядки, наушники, чехлы','Quvvatlagichlar, quloqchinlar, g''iloflar','Chargers, headphones, cases',null,'/category/tech-accessories',null,4),
('popular','Популярные товары','Ommabop mahsulotlar','Popular products',null,null,null,null,null,null,5),
('new_arrivals','Новинки','Yangi mahsulotlar','New arrivals',null,null,null,null,null,null,6),
('countdown','Новогодняя распродажа','Yangi yil chegirmasi','New Year sale','До конца акции','Aksiya tugashiga','Until the end of the sale',null,'/search','2026-12-31',7),
('featured','Рекомендуем','Tavsiya etamiz','Recommended',null,null,null,null,null,null,8),
('info_banner','Оплата при получении','Yetkazilganda to''lov','Pay on delivery','Без онлайн-оплаты: менеджер позвонит для подтверждения','Onlayn to''lovsiz: menejer tasdiqlash uchun qo''ng''iroq qiladi','No online payment: a manager will call to confirm',null,null,null,9);
insert into public.store_settings(id,store_name,phone,address,working_hours) values (1,'Nova Savdo','+998 71 200 00 00','Toshkent, O''zbekiston','Har kuni 9:00–21:00');
insert into public.promotions(name,discount_percent,starts_at,ends_at) values ('Yangi yil chegirmasi',20,'2026-12-01','2026-12-31');
insert into public.popular_searches(query,hits) values ('quloqchin',50),('krossovka',40),('ko''ylak',30),('quvvatlagich',25),('konstruktor',20);

-- ===== drizzle/migrations/0001_admin_phase3.sql =====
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

-- ===== drizzle/migrations/0002_media_policies.sql =====
create policy "media admin all" on storage.objects for all to authenticated using (bucket_id='media' and public.has_role(auth.uid(),'admin')) with check (bucket_id='media' and public.has_role(auth.uid(),'admin'));

-- ===== drizzle/migrations/0003_admin_finance_order_tracking.sql =====
ALTER TABLE public.orders ADD COLUMN is_paid boolean NOT NULL DEFAULT false, ADD COLUMN customer_contacted boolean NOT NULL DEFAULT false;
ALTER TABLE public.order_items ADD COLUMN delivery_stage text NOT NULL DEFAULT 'china' CHECK (delivery_stage IN ('china','cargo','delivered')), ADD COLUMN china_departed_at date;
CREATE TABLE public.finance_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entry_date date NOT NULL DEFAULT CURRENT_DATE,
 direction text NOT NULL CHECK (direction IN ('income','expense')),
 category text NOT NULL CHECK (category IN ('income','opex','marketing','logistic','purchase','other')),
 amount numeric(14,2) NOT NULL CHECK (amount > 0),
 note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_entries TO authenticated;
GRANT ALL ON public.finance_entries TO service_role;
ALTER TABLE public.finance_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin finance" ON public.finance_entries FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ===== drizzle/migrations/0004_add_outfit_builder.sql =====
ALTER TABLE public.products
  ADD COLUMN outfit_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN outfit_category text,
  ADD COLUMN outfit_default_position text NOT NULL DEFAULT 'auto',
  ADD COLUMN outfit_default_scale numeric NOT NULL DEFAULT 1,
  ADD COLUMN outfit_layer_priority integer NOT NULL DEFAULT 0;

ALTER TABLE public.products
  ADD CONSTRAINT products_outfit_scale_check CHECK (outfit_default_scale BETWEEN 0.5 AND 2),
  ADD CONSTRAINT products_outfit_position_check CHECK (outfit_default_position IN ('auto','center','left','right','top','bottom'));

CREATE TABLE public.product_outfit_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, color)
);
GRANT SELECT ON public.product_outfit_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_outfit_images TO authenticated;
GRANT ALL ON public.product_outfit_images TO service_role;
ALTER TABLE public.product_outfit_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public outfit images read" ON public.product_outfit_images FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin outfit images write" ON public.product_outfit_images FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX product_outfit_images_product_idx ON public.product_outfit_images(product_id);

CREATE TABLE public.outfit_discount_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  discount_percentage integer NOT NULL CHECK (discount_percentage BETWEEN 1 AND 90),
  required_categories text[] NOT NULL DEFAULT '{}',
  required_product_ids uuid[] NOT NULL DEFAULT '{}',
  additional_categories text[] NOT NULL DEFAULT '{}',
  minimum_quantity integer NOT NULL DEFAULT 1 CHECK (minimum_quantity BETWEEN 1 AND 50),
  discount_scope text NOT NULL DEFAULT 'entire' CHECK (discount_scope IN ('entire','qualifying')),
  priority integer NOT NULL DEFAULT 0,
  starts_at date NOT NULL DEFAULT CURRENT_DATE,
  ends_at date NOT NULL DEFAULT '2099-12-31',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at >= starts_at)
);
GRANT SELECT ON public.outfit_discount_rules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.outfit_discount_rules TO authenticated;
GRANT ALL ON public.outfit_discount_rules TO service_role;
ALTER TABLE public.outfit_discount_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public active outfit discounts read" ON public.outfit_discount_rules FOR SELECT TO anon USING (is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE);
CREATE POLICY "admin outfit discounts read" ON public.outfit_discount_rules FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR (is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE));
CREATE POLICY "admin outfit discounts write" ON public.outfit_discount_rules FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX outfit_discount_rules_active_idx ON public.outfit_discount_rules(is_active, starts_at, ends_at, priority DESC);

INSERT INTO public.outfit_discount_rules
  (name, discount_percentage, required_categories, minimum_quantity, discount_scope, priority, starts_at, ends_at)
VALUES
  ('Верхняя одежда и низ — 8%', 8, '{outerwear,bottoms}', 2, 'entire', 10, CURRENT_DATE, '2099-12-31'),
  ('Образ из трёх вещей — 10%', 10, '{outerwear,bottoms,tops}', 3, 'entire', 20, CURRENT_DATE, '2099-12-31'),
  ('Образ с обувью — 12%', 12, '{outerwear,bottoms,tops,shoes}', 4, 'entire', 30, CURRENT_DATE, '2099-12-31'),
  ('Полный образ — 15%', 15, '{outerwear,bottoms,tops,shoes}', 5, 'entire', 40, CURRENT_DATE, '2099-12-31');

CREATE TABLE public.saved_outfits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  selected_items jsonb NOT NULL DEFAULT '[]',
  composition_data jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_outfits TO authenticated;
GRANT ALL ON public.saved_outfits TO service_role;
ALTER TABLE public.saved_outfits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own saved outfits read" ON public.saved_outfits FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own saved outfits insert" ON public.saved_outfits FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own saved outfits update" ON public.saved_outfits FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own saved outfits delete" ON public.saved_outfits FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX saved_outfits_user_idx ON public.saved_outfits(user_id, updated_at DESC);

ALTER TABLE public.order_items
  ADD COLUMN original_price numeric,
  ADD COLUMN outfit_rule_id uuid REFERENCES public.outfit_discount_rules(id) ON DELETE SET NULL,
  ADD COLUMN outfit_discount_percent integer NOT NULL DEFAULT 0 CHECK (outfit_discount_percent BETWEEN 0 AND 90);
UPDATE public.order_items SET original_price = price WHERE original_price IS NULL;

CREATE OR REPLACE FUNCTION public.outfit_category_matches(_required text, _actual text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(coalesce(_required,'')) = lower(coalesce(_actual,''))
    OR (lower(_required) = 'tops' AND lower(_actual) IN ('tops','shirts','t-shirts','sweaters'))
    OR (lower(_required) = 'bottoms' AND lower(_actual) IN ('bottoms','pants','jeans'))
    OR (lower(_required) = 'outerwear' AND lower(_actual) IN ('outerwear','jackets','blazers','coats'))
    OR (lower(_required) IN ('hats','caps-hats') AND lower(_actual) IN ('hats','caps-hats'));
$$;

CREATE OR REPLACE FUNCTION public.quote_outfit(_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  it jsonb; p record; r record; best record; normalized jsonb := '[]'::jsonb;
  _qty integer; _color text; _size text; _original numeric := 0; _base numeric := 0;
  _final numeric := 0; _unit numeric; _qualifies boolean; _result_items jsonb := '[]'::jsonb;
BEGIN
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 50 THEN
    RAISE EXCEPTION 'invalid_outfit';
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (it->>'quantity')::integer;
    IF _qty IS NULL OR _qty < 1 OR _qty > 20 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
    _color := left(coalesce(it->>'color',''),30);
    _size := nullif(left(coalesce(it->>'size',''),30),'');
    SELECT pr.id, pr.name_ru, pr.price, pr.sizes, pr.colors, pr.outfit_category, i.quantity AS stock
      INTO p FROM public.products pr JOIN public.inventory i ON i.product_id = pr.id
      WHERE pr.id = (it->>'productId')::uuid AND pr.is_active AND pr.outfit_enabled;
    IF NOT FOUND THEN RAISE EXCEPTION 'outfit_product_unavailable'; END IF;
    IF p.stock < _qty THEN RAISE EXCEPTION 'out_of_stock:%', p.name_ru; END IF;
    IF array_length(p.sizes,1) IS NOT NULL AND (_size IS NULL OR NOT _size = ANY(p.sizes)) THEN RAISE EXCEPTION 'invalid_size'; END IF;
    IF array_length(p.colors,1) IS NOT NULL AND (_color = '' OR NOT _color = ANY(p.colors)) THEN RAISE EXCEPTION 'invalid_color'; END IF;
    IF array_length(p.colors,1) IS NULL THEN _color := ''; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.product_outfit_images oi WHERE oi.product_id = p.id AND oi.color = _color) THEN
      RAISE EXCEPTION 'outfit_image_missing';
    END IF;
    normalized := normalized || jsonb_build_object('productId',p.id,'color',_color,'size',_size,'quantity',_qty,'originalPrice',p.price,'category',p.outfit_category);
    _original := _original + p.price * _qty;
  END LOOP;

  FOR r IN SELECT * FROM public.outfit_discount_rules WHERE is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE LOOP
    IF (SELECT coalesce(sum((it->>'quantity')::integer),0) FROM jsonb_array_elements(normalized) it) < r.minimum_quantity THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(r.required_categories) req
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(normalized) it WHERE public.outfit_category_matches(req, it->>'category'))
    ) THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(r.additional_categories) req
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(normalized) it WHERE public.outfit_category_matches(req, it->>'category'))
    ) THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(r.required_product_ids) req
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(normalized) it WHERE (it->>'productId')::uuid = req)
    ) THEN CONTINUE; END IF;
    IF best.id IS NULL OR r.discount_percentage > best.discount_percentage OR (r.discount_percentage = best.discount_percentage AND r.priority > best.priority) THEN
      best := r;
    END IF;
  END LOOP;

  IF best.id IS NOT NULL THEN
    FOR it IN SELECT * FROM jsonb_array_elements(normalized) LOOP
      _qualifies := best.discount_scope = 'entire'
        OR EXISTS (SELECT 1 FROM unnest(best.required_categories || best.additional_categories) cat WHERE public.outfit_category_matches(cat, it->>'category'))
        OR (it->>'productId')::uuid = ANY(best.required_product_ids)
        OR (cardinality(best.required_categories || best.additional_categories || best.required_product_ids) = 0 AND best.minimum_quantity > 1);
      IF _qualifies THEN _base := _base + (it->>'originalPrice')::numeric * (it->>'quantity')::integer; END IF;
    END LOOP;
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(normalized) LOOP
    _qualifies := best.id IS NOT NULL AND (best.discount_scope = 'entire'
      OR EXISTS (SELECT 1 FROM unnest(best.required_categories || best.additional_categories) cat WHERE public.outfit_category_matches(cat, it->>'category'))
      OR (it->>'productId')::uuid = ANY(best.required_product_ids)
      OR (cardinality(best.required_categories || best.additional_categories || best.required_product_ids) = 0 AND best.minimum_quantity > 1));
    _unit := round((it->>'originalPrice')::numeric * CASE WHEN _qualifies THEN 1 - best.discount_percentage / 100.0 ELSE 1 END);
    _final := _final + _unit * (it->>'quantity')::integer;
    _result_items := _result_items || jsonb_build_object(
      'productId',it->>'productId','color',it->>'color','size',it->>'size','quantity',it->>'quantity',
      'originalPrice',it->>'originalPrice','unitPrice',_unit
    );
  END LOOP;

  RETURN jsonb_build_object(
    'items',_result_items,'originalTotal',_original,'total',_final,'savings',_original-_final,
    'ruleId',CASE WHEN best.id IS NULL THEN NULL ELSE best.id END,
    'discountPercentage',coalesce(best.discount_percentage,0)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.quote_outfit(jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.quote_outfit(jsonb) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.place_order(_name text, _phone text, _address text, _comment text, _items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _cust uuid; _order uuid; _num bigint; _total numeric := 0; it jsonb; p record; _qty integer;
  _group text; _group_items jsonb; _quote jsonb; _priced jsonb; _groups jsonb := '{}'::jsonb;
  _unit numeric; _rule uuid; _percent integer := 0;
BEGIN
  _name := btrim(coalesce(_name,'')); _phone := btrim(coalesce(_phone,''));
  IF char_length(_name) < 2 OR char_length(_name) > 80 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF _phone !~ '^\+998[0-9]{9}$' THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 50 THEN RAISE EXCEPTION 'empty_cart'; END IF;
  _address := nullif(left(btrim(coalesce(_address,'')),300),''); _comment := nullif(left(btrim(coalesce(_comment,'')),500),'');

  INSERT INTO customers(phone,name,address,user_id) VALUES (_phone,_name,_address,auth.uid())
  ON CONFLICT (phone) DO UPDATE SET name=excluded.name, address=coalesce(excluded.address,customers.address), user_id=coalesce(customers.user_id, excluded.user_id)
  RETURNING id INTO _cust;
  INSERT INTO orders(customer_id,user_id,customer_name,phone,address,comment,total) VALUES (_cust,auth.uid(),_name,_phone,_address,_comment,0)
  RETURNING id, number INTO _order, _num;
  UPDATE customers SET orders_count = (SELECT count(*) FROM orders WHERE customer_id = _cust) WHERE id = _cust;

  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (it->>'quantity')::integer;
    IF _qty IS NULL OR _qty < 1 OR _qty > 999 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
    SELECT pr.id, pr.name_ru, pr.price, i.quantity AS stock INTO p
      FROM products pr JOIN inventory i ON i.product_id = pr.id
      WHERE pr.id = (it->>'productId')::uuid AND pr.is_active FOR UPDATE OF i;
    IF NOT FOUND THEN RAISE EXCEPTION 'product_unavailable'; END IF;
    IF p.stock < _qty THEN RAISE EXCEPTION 'out_of_stock:%', p.name_ru; END IF;

    _unit := p.price; _rule := NULL; _percent := 0;
    _group := nullif(left(coalesce(it->>'outfitGroupId',''),80),'');
    IF _group IS NOT NULL THEN
      IF NOT _groups ? _group THEN
        SELECT jsonb_agg(value) INTO _group_items FROM jsonb_array_elements(_items) WHERE value->>'outfitGroupId' = _group;
        _quote := public.quote_outfit(_group_items);
        _groups := jsonb_set(_groups, ARRAY[_group], _quote);
      ELSE
        _quote := _groups->_group;
      END IF;
      SELECT value INTO _priced FROM jsonb_array_elements(_quote->'items')
        WHERE value->>'productId' = it->>'productId'
          AND coalesce(value->>'color','') = coalesce(it->>'color','')
          AND coalesce(value->>'size','') = coalesce(it->>'size','') LIMIT 1;
      IF _priced IS NULL THEN RAISE EXCEPTION 'invalid_outfit'; END IF;
      _unit := (_priced->>'unitPrice')::numeric;
      _rule := nullif(_quote->>'ruleId','')::uuid;
      _percent := coalesce((_quote->>'discountPercentage')::integer,0);
    END IF;

    UPDATE inventory SET quantity = quantity - _qty, updated_at = now() WHERE product_id = p.id;
    UPDATE products SET popularity = popularity + _qty WHERE id = p.id;
    INSERT INTO order_items(order_id,product_id,name,price,original_price,quantity,size,color,outfit_rule_id,outfit_discount_percent)
      VALUES (_order,p.id,p.name_ru,_unit,p.price,_qty,left(it->>'size',30),left(it->>'color',30),_rule,_percent);
    _total := _total + _unit * _qty;
  END LOOP;
  UPDATE orders SET total=_total WHERE id=_order;
  RETURN jsonb_build_object('id',_order,'number',_num,'total',_total);
END;
$$;
REVOKE ALL ON FUNCTION public.place_order(text,text,text,text,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(text,text,text,text,jsonb) TO anon, authenticated, service_role;

CREATE TRIGGER product_outfit_images_touch BEFORE UPDATE ON public.product_outfit_images FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER outfit_discount_rules_touch BEFORE UPDATE ON public.outfit_discount_rules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER saved_outfits_touch BEFORE UPDATE ON public.saved_outfits FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ===== storage buckets (were created by Lovable outside migrations) =====
insert into storage.buckets (id, name, public) values
  ('media','media',false),
  ('product-images','product-images',true),
  ('category-images','category-images',true),
  ('banners','banners',true)
on conflict (id) do nothing;
commit;
