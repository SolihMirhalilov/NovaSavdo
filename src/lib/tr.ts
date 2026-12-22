import { getState } from "./store";

/** Russian source text -> [uz, en]. Russian is the source language; Uzbek is the default locale. */
const DICT: Record<string, [string, string]> = {
"Собери свой образ — получи скидку до {n}%": [
"O'z obrazingizni yig'ing — {n}% gacha chegirma oling",
"Build your look — get up to {n}% off"
],
"Собери свой образ и получи скидку": [
"O'z obrazingizni yig'ing va chegirma oling",
"Build your look and get a discount"
],
"Чем полнее образ, тем больше скидка": [
"Obraz qanchalik to'liq bo'lsa, chegirma shuncha katta",
"The fuller the look, the bigger the discount"
],
"Собрать образ": [
"Obraz yig'ish",
"Build a look"
],
"Nuqta — на главную": [
"Nuqta — bosh sahifa",
"Nuqta — home"
],
"Адрес доставки": [
"Yetkazib berish manzili",
"Delivery address"
],
"Адрес": [
"Manzil",
"Address"
],
"Больше": [
"Ko'proq",
"More"
],
"Бренд": [
"Brend",
"Brand"
],
"В доставке": [
"Yetkazilmoqda",
"Shipping"
],
"В избранное": [
"Saralanganlarga",
"Add to favorites"
],
"В избранном пока пусто": [
"Saralanganlar hozircha bo'sh",
"No favorites yet"
],
"Введите номер в формате +998 XX XXX XX XX": [
"Raqamni +998 XX XXX XX XX formatida kiriting",
"Enter the number as +998 XX XXX XX XX"
],
"Вы покупаете как гость — регистрация не нужна. Данные сохраняются на этом устройстве.": [
"Siz mehmon sifatida xarid qilyapsiz — ro'yxatdan o'tish shart emas. Ma'lumotlar shu qurilmada saqlanadi.",
"You're shopping as a guest — no sign-up needed. Your data is saved on this device."
],
"Главная": [
"Bosh sahifa",
"Home"
],
"Добавьте товары из каталога, чтобы оформить заказ.": [
"Buyurtma berish uchun katalogdan mahsulot qo'shing.",
"Add products from the catalog to place an order."
],
"Доставлен": [
"Yetkazildi",
"Delivered"
],
"Заказы": [
"Buyurtmalar",
"Orders"
],
"Зарядное устройство": [
"Quvvatlagich",
"Charger"
],
"Избранное": [
"Saralangan",
"Favorites"
],
"Имя *": [
"Ism *",
"Name *"
],
"Имя": [
"Ism",
"Name"
],
"Кабинет": [
"Kabinet",
"Account"
],
"Каталог": [
"Katalog",
"Catalog"
],
"Категория": [
"Kategoriya",
"Category"
],
"Категории": [
"Kategoriyalar",
"Categories"
],
"Конструктор": [
"Konstruktor",
"Building set"
],
"Корзина пуста": [
"Savat bo'sh",
"Your cart is empty"
],
"Корзина": [
"Savat",
"Cart"
],
"Кроссовки": [
"Krossovka",
"Sneakers"
],
"Личные данные": [
"Shaxsiy ma'lumotlar",
"Personal info"
],
"Личный кабинет": [
"Shaxsiy kabinet",
"My account"
],
"Меньше": [
"Kamroq",
"Less"
],
"Нажмите на сердечко на карточке товара, чтобы сохранить его.": [
"Saqlash uchun mahsulot kartasidagi yurakchani bosing.",
"Tap the heart on a product card to save it."
],
"Найти": [
"Qidirish",
"Search"
],
"Наушники": [
"Quloqchin",
"Headphones"
],
"Новые поступления": [
"Yangi kelganlar",
"New arrivals"
],
"Новинки": [
"Yangi",
"Newest"
],
"Новый": [
"Yangi",
"New"
],
"Отменён": [
"Bekor qilindi",
"Cancelled"
],
"Оформление заказа": [
"Buyurtmani rasmiylashtirish",
"Checkout"
],
"Очистить": [
"Tozalash",
"Clear"
],
"Платье": [
"Ko'ylak",
"Dress"
],
"По релевантности": [
"Mosligi bo'yicha",
"Relevance"
],
"Подтверждён": [
"Tasdiqlandi",
"Confirmed"
],
"Поиск": [
"Qidiruv",
"Search"
],
"Популярные": [
"Ommabop",
"Popular"
],
"Размер": [
"O'lcham",
"Size"
],
"Слишком длинное имя": [
"Ism juda uzun",
"Name is too long"
],
"Сначала дешевле": [
"Avval arzonlari",
"Price: low to high"
],
"Сначала дороже": [
"Avval qimmatlari",
"Price: high to low"
],
"Сортировка": [
"Saralash",
"Sort"
],
"Сохранено": [
"Saqlandi",
"Saved"
],
"Спасибо за заказ! Ваша заявка принята. Мы скоро позвоним вам для подтверждения.": [
"Buyurtmangiz uchun rahmat! So'rovingiz qabul qilindi. Tasdiqlash uchun tez orada qo'ng'iroq qilamiz.",
"Thank you for your order! Your request has been received. We'll call you soon to confirm."
],
"Телефон *": [
"Telefon *",
"Phone *"
],
"Телефон": [
"Telefon",
"Phone"
],
"Товар добавлен в корзину": [
"Mahsulot savatga qo'shildi",
"Added to cart"
],
"Убрать из избранного": [
"Saralanganlardan olib tashlash",
"Remove from favorites"
],
"Удалить": [
"O'chirish",
"Remove"
],
"Укажите имя": [
"Ismingizni kiriting",
"Enter your name"
],
"Цвет": [
"Rang",
"Color"
],
"Цена, сум": [
"Narx, so'm",
"Price, UZS"
],
"Язык": [
"Til",
"Language"
],
"дн": [
"kun",
"d"
],
"до": [
"gacha",
"to"
],
"мин": [
"daq",
"min"
],
"от": [
"dan",
"from"
],
"сек": [
"son",
"s"
],
"ч": [
"soat",
"h"
],
"Everything you need. Оформите заказ — мы позвоним для подтверждения. Оплата при получении.": [
"Everything you need. Buyurtma bering — tasdiqlash uchun qo'ng'iroq qilamiz. To'lov yetkazilganda.",
"Everything you need. Place an order — we'll call to confirm. Pay on delivery."
],
"В каталог": [
"Katalogga",
"To catalog"
],
"Ваш заказ": [
"Buyurtmangiz",
"Your order"
],
"Доставка по Ташкенту и регионам": [
"Toshkent va viloyatlarga yetkazib berish",
"Delivery in Tashkent and regions"
],
"Заказов пока нет.": [
"Hozircha buyurtmalar yo'q.",
"No orders yet."
],
"Итого": [
"Jami",
"Total"
],
"Мои заказы": [
"Buyurtmalarim",
"My orders"
],
"Ничего не найдено": [
"Hech narsa topilmadi",
"Nothing found"
],
"Онлайн-оплата не нужна. После оформления менеджер позвонит вам, чтобы подтвердить заказ и доставку.": [
"Onlayn to'lov kerak emas. Buyurtmadan so'ng menejer qo'ng'iroq qilib, buyurtma va yetkazishni tasdiqlaydi.",
"No online payment needed. After you order, a manager will call to confirm the order and delivery."
],
"Оплата при получении — менеджер позвонит для подтверждения": [
"To'lov yetkazilganda — menejer tasdiqlash uchun qo'ng'iroq qiladi",
"Pay on delivery — a manager will call to confirm"
],
"Оплата при получении. Онлайн-оплата не требуется.": [
"To'lov yetkazilganda. Onlayn to'lov talab qilinmaydi.",
"Pay on delivery. No online payment required."
],
"Открыть": [
"Ochish",
"Open"
],
"Оформить заказ": [
"Buyurtma berish",
"Place order"
],
"Перейти в каталог": [
"Katalogga o'tish",
"Go to catalog"
],
"По вашему запросу ничего не найдено. Попробуйте изменить фильтры.": [
"So'rovingiz bo'yicha hech narsa topilmadi. Filtrlarni o'zgartirib ko'ring.",
"Nothing matches your search. Try changing the filters."
],
"Подтвердить заказ": [
"Buyurtmani tasdiqlash",
"Confirm order"
],
"Популярные запросы": [
"Ommabop so'rovlar",
"Popular searches"
],
"Сбросить фильтры": [
"Filtrlarni tozalash",
"Reset filters"
],
"Прокрутить влево": [
"Chapga surish",
"Scroll left"
],
"Прокрутить вправо": [
"O'ngga surish",
"Scroll right"
],
"Смотреть все": [
"Barchasi",
"View all"
],
"Сохранить": [
"Saqlash",
"Save"
],
"Только в наличии": [
"Faqat mavjudlari",
"In stock only"
],
"Фильтры": [
"Filtrlar",
"Filters"
],
"Заказ №": [
"Buyurtma №",
"Order #"
],
"Результаты по запросу": [
"Qidiruv natijalari",
"Results for"
],
"Все товары": [
"Barcha mahsulotlar",
"All products"
],
"Арт.": [
"Art.",
"SKU"
],
"Бренд:": [
"Brend:",
"Brand:"
],
"История": [
"Tarix",
"History"
],
"Контакты": [
"Aloqa",
"Contacts"
],
"Категория не найдена": [
"Kategoriya topilmadi",
"Category not found"
],
"Комментарий": [
"Izoh",
"Comment"
],
"На главную": [
"Bosh sahifaga",
"Home"
],
"Найдено:": [
"Topildi:",
"Found:"
],
"Описание": [
"Tavsif",
"Description"
],
"Скидка": [
"Chegirma",
"Discount"
],
"Товар не найден": [
"Mahsulot topilmadi",
"Product not found"
],
"Товаров в избранном:": [
"Saralangan mahsulotlar:",
"Favorite products:"
],
"Характеристики": [
"Xususiyatlar",
"Specifications"
],
"Товары": [
"Mahsulotlar",
"Items"
],
"шт.": [
"dona",
"pcs"
],
"Показать": [
"Ko'rsatish",
"Show"
],
"товаров": [
"mahsulot",
"products"
],
"Закрыть": [
"Yopish",
"Close"
],
"Похожие товары": [
"O'xshash mahsulotlar",
"Similar products"
],
"В корзину": [
"Savatga",
"Add to cart"
],
"В наличии": [
"Mavjud",
"In stock"
],
"Нет в наличии": [
"Mavjud emas",
"Out of stock"
],
"Если есть вопросы — звоните:": [
"Savollar bo'lsa, qo'ng'iroq qiling:",
"Questions? Call us:"
],
"Тема": [
"Mavzu",
"Theme"
],
"Ma'lumotlarni yuklab bo'lmadi": [
"Ma'lumotlarni yuklab bo'lmadi",
"Couldn't load data"
],
"Qayta urinish": [
"Qayta urinish",
"Try again"
]
};

export function tr(ru: string): string {
  const l = getState().locale;
  if (l === "ru") return ru;
  const e = DICT[ru];
  return e ? (l === "uz" ? e[0] : e[1]) : ru;
}
