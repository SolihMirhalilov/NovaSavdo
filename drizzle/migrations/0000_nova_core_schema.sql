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