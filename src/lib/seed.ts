import type { Category, HomeWidget, Product, Promotion, StoreState } from "./types";

const cat = (id: string, slug: string, name: string, icon: string, parentId: string | null, sortOrder: number): Category =>
  ({ id, slug, name, icon, parentId, sortOrder, isActive: true });

export const seedCategories: Category[] = [
  cat("c1", "men", "Мужские товары", "Shirt", null, 1),
  cat("c2", "women", "Женские товары", "Sparkles", null, 2),
  cat("c3", "home", "Для дома", "Sofa", null, 3),
  cat("c4", "kids", "Для детей", "Baby", null, 4),
  cat("c5", "tech-accessories", "Аксессуары для техники", "Headphones", null, 5),
  cat("c6", "men-accessories", "Аксессуары для мужчин", "Watch", null, 6),
  cat("c7", "entertainment", "Развлечения", "Gamepad2", null, 7),
  cat("c1a", "men-shirts", "Рубашки", "Shirt", "c1", 1),
  cat("c1b", "men-shoes", "Обувь", "Footprints", "c1", 2),
  cat("c2a", "women-dresses", "Платья", "Sparkles", "c2", 1),
  cat("c2b", "women-bags", "Сумки", "ShoppingBag", "c2", 2),
  cat("c3a", "kitchen", "Кухня", "CookingPot", "c3", 1),
  cat("c5a", "chargers", "Зарядные устройства", "BatteryCharging", "c5", 1),
  cat("c5b", "audio", "Наушники и аудио", "Headphones", "c5", 2),
];

type P = [slug: string, name: string, brand: string, categoryId: string, price: number, oldPrice: number | undefined, stock: number, sizes: string[], colors: string[], featured?: boolean];
const raw: P[] = [
  ["classic-oxford-shirt", "Рубашка Oxford классическая", "Nova Basic", "c1a", 189000, 249000, 24, ["S", "M", "L", "XL"], ["Белый", "Голубой"]],
  ["leather-sneakers", "Кроссовки кожаные городские", "UrbanStep", "c1b", 459000, 590000, 12, ["40", "41", "42", "43", "44"], ["Белый", "Чёрный"], true],
  ["men-chino-pants", "Брюки чинос мужские", "Nova Basic", "c1", 229000, undefined, 30, ["30", "32", "34", "36"], ["Бежевый", "Синий"]],
  ["men-hoodie", "Худи оверсайз хлопковое", "StreetLab", "c1", 279000, 349000, 0, ["M", "L", "XL"], ["Серый", "Чёрный"]],
  ["summer-midi-dress", "Платье миди летнее", "Lumi", "c2a", 319000, 420000, 18, ["XS", "S", "M", "L"], ["Розовый", "Белый"], true],
  ["women-tote-bag", "Сумка-шоппер из экокожи", "Lumi", "c2b", 259000, undefined, 15, [], ["Коричневый", "Чёрный"]],
  ["silk-scarf", "Платок шёлковый с принтом", "Samarkand Silk", "c2", 149000, 199000, 40, [], ["Синий", "Бордовый"]],
  ["women-cardigan", "Кардиган вязаный", "Lumi", "c2", 289000, undefined, 9, ["S", "M", "L"], ["Молочный"]],
  ["ceramic-cookware-set", "Набор посуды керамический, 7 предметов", "HomePro", "c3a", 899000, 1190000, 7, [], ["Серый", "Красный"], true],
  ["cotton-bedding-set", "Комплект постельного белья, евро", "Soft Home", "c3", 399000, 520000, 20, ["1.5", "2", "Евро"], ["Белый", "Голубой"]],
  ["electric-kettle", "Электрочайник стеклянный 1.7 л", "HomePro", "c3a", 219000, 279000, 33, [], ["Прозрачный"]],
  ["aroma-candle", "Свеча ароматическая «Чайхана»", "Soft Home", "c3", 79000, undefined, 60, [], []],
  ["kids-constructor", "Конструктор «Город» 520 деталей", "BrickBox", "c4", 349000, 429000, 14, [], [], true],
  ["kids-backpack", "Рюкзак школьный ортопедический", "SmartKid", "c4", 299000, undefined, 25, [], ["Синий", "Розовый"]],
  ["baby-bodysuit-set", "Набор боди для малышей, 3 шт", "SmartKid", "c4", 129000, 159000, 50, ["56", "62", "68", "74"], ["Белый"]],
  ["fast-charger-65w", "Зарядное устройство GaN 65W", "VoltX", "c5a", 249000, 329000, 45, [], ["Белый", "Чёрный"], true],
  ["wireless-earbuds", "Беспроводные наушники Pro ANC", "SoundMax", "c5b", 549000, 790000, 22, [], ["Белый", "Чёрный"], true],
  ["powerbank-20000", "Повербанк 20000 мАч", "VoltX", "c5a", 289000, undefined, 3, [], ["Чёрный"]],
  ["phone-case-magsafe", "Чехол для смартфона с MagSafe", "CaseLab", "c5", 99000, 139000, 80, [], ["Прозрачный", "Синий"]],
  ["mens-watch-steel", "Часы мужские, сталь", "Tempus", "c6", 749000, 990000, 6, [], ["Серебро", "Чёрный"], true],
  ["leather-wallet", "Кошелёк из натуральной кожи", "Tempus", "c6", 189000, undefined, 28, [], ["Коричневый", "Чёрный"]],
  ["sunglasses-polar", "Очки солнцезащитные поляризационные", "SunWay", "c6", 159000, 219000, 35, [], ["Чёрный"]],
  ["board-game-family", "Настольная игра для всей семьи", "PlayTime", "c7", 179000, 229000, 19, [], []],
  ["gamepad-wireless", "Геймпад беспроводной для ПК и смартфона", "SoundMax", "c7", 329000, undefined, 11, [], ["Чёрный", "Белый"]],
];

export const seedProducts: Product[] = raw.map(([slug, name, brand, categoryId, price, oldPrice, stock, sizes, colors, featured], i) => ({
  id: `p${i + 1}`,
  slug, name, brand, categoryId, price, oldPrice, stock,
  description: `${name} от бренда ${brand}. Качественные материалы, продуманный дизайн и доставка по Ташкенту и всему Узбекистану.`,
  sku: `NV-${String(10001 + i)}`,
  barcode: String(4780000000000 + (i + 1) * 137),
  images: [1, 2, 3].map((n) => `https://picsum.photos/seed/${slug}-${n}/800/800`),
  specs: { Бренд: brand, Гарантия: "14 дней на возврат", "Страна производства": i % 3 ? "Узбекистан" : "Турция" },
  variants: { sizes, colors },
  popularity: (i * 37) % 100,
  createdAt: new Date(Date.UTC(2026, 9, 1 + i)).toISOString(),
  isFeatured: !!featured,
  isActive: true,
}));

const w = (id: string, type: HomeWidget["type"], title: string, sortOrder: number, extra: Partial<HomeWidget> = {}): HomeWidget =>
  ({ id, type, title, sortOrder, isEnabled: true, limit: 10, ...extra });

export const seedWidgets: HomeWidget[] = [
  w("w1", "hero_banner", "Всё, что нужно — в одном месте", 1, { subtitle: "Заказывайте онлайн, мы перезвоним и привезём", link: "/catalog", image: "https://picsum.photos/seed/nova-hero/1600/600" }),
  w("w2", "category_grid", "Категории", 2),
  w("w3", "flash_sale", "Горячие скидки дня", 3, { endsAt: new Date(Date.UTC(2026, 11, 31)).toISOString() }),
  w("w4", "promo_banner", "Аксессуары для техники до −30%", 4, { subtitle: "Зарядки, наушники, чехлы", link: "/category/tech-accessories" }),
  w("w5", "popular", "Популярные товары", 5),
  w("w6", "new_arrivals", "Новинки", 6),
  w("w7", "countdown", "Новогодняя распродажа", 7, { subtitle: "До конца акции", endsAt: new Date(Date.UTC(2026, 11, 31)).toISOString(), link: "/search?q=" }),
  w("w8", "featured", "Рекомендуем", 8),
  w("w9", "info_banner", "Оплата при получении", 9, { subtitle: "Без онлайн-оплаты: оформите заявку, и менеджер позвонит для подтверждения" }),
];

export const seedPromotions: Promotion[] = [
  { id: "pr1", name: "Новогодняя распродажа", discountPercent: 20, categoryId: null, startsAt: "2026-12-01", endsAt: "2026-12-31", isActive: true },
];

export const seedState: StoreState = {
  categories: seedCategories,
  products: seedProducts,
  orders: [],
  widgets: seedWidgets,
  promotions: seedPromotions,
  settings: { storeName: "Nuqta", phone: "+998 71 200 00 00", address: "Ташкент, Узбекистан", workingHours: "Ежедневно 9:00–21:00", defaultLocale: "ru" },
  cart: [],
  favorites: [],
  searchHistory: [],
  profile: { name: "", phone: "", address: "" },
  mySizes: {},
  locale: "ru",
};
