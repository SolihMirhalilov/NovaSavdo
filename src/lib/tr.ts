import { getState } from "./store";
import type { Locale } from "./types";

/**
 * Language the page is being drawn in. The shop layout sets it from the store while it renders,
 * so while React hydrates (and still shows the server's Uzbek HTML) tr() keeps returning Uzbek,
 * even though the shopper's saved language has already been read from the browser.
 * Outside the shop layout (toasts, admin) it falls back to the store.
 */
let renderLocale: Locale | null = null;
export function setRenderLocale(locale: Locale) { renderLocale = locale; }
const currentLocale = (): Locale => renderLocale ?? getState().locale;

/** Russian source text -> [uz, en]. Russian is the source language; Uzbek is the default locale. */
const DICT: Record<string, [string, string]> = {
"сум": [
"so'm",
"UZS"
],
"Сейчас открывается много магазинов. Попробуйте через час.": [
"Hozir ko'p do'kon ochilmoqda. Bir soatdan keyin urinib ko'ring.",
"A lot of shops are opening right now. Please try again in an hour."
],
"Войдите через Google. Магазин и кабинет продавца откроются на этом аккаунте сразу, без заявки и ожидания.": [
"Google orqali kiring. Do'kon va sotuvchi kabineti shu akkauntda darhol ochiladi, arizasiz va kutishsiz.",
"Sign in with Google. Your shop and seller cabinet open on this account right away, with no application and no waiting."
],
"Ваш магазин «{shop}» уже открыт": [
"«{shop}» do'koningiz allaqachon ochilgan",
"Your shop «{shop}» is already open"
],
"Покупатели увидят его, когда Nuqta опубликует магазин. Пока добавляйте товары в кабинете.": [
"Nuqta do'konni e'lon qilganda xaridorlar uni ko'radi. Hozircha kabinetda mahsulot qo'shing.",
"Shoppers will see it once Nuqta publishes the shop. Meanwhile, add products in your cabinet."
],
"Магазин виден покупателям.": [
"Do'kon xaridorlarga ko'rinadi.",
"Your shop is visible to shoppers."
],
"Магазин откроется сразу. Добавляйте товары, фото и цены в кабинете, а покупатели увидят магазин после проверки Nuqta.": [
"Do'kon darhol ochiladi. Kabinetda mahsulot, rasm va narxlarni qo'shing, xaridorlar esa do'konni Nuqta tekshirgandan keyin ko'radi.",
"Your shop opens right away. Add products, photos and prices in the cabinet, and shoppers will see the shop after Nuqta checks it."
],
"Открываем…": [
"Ochilmoqda…",
"Opening…"
],
"Открыть магазин": [
"Do'kon ochish",
"Open a shop"
],
"Эти данные видит только Nuqta, чтобы связаться с вами по магазину.": [
"Bu ma'lumotlarni faqat Nuqta ko'radi, do'kon bo'yicha siz bilan bog'lanish uchun.",
"Only Nuqta sees these details, to contact you about your shop."
],
"Политика конфиденциальности": [
"Maxfiylik siyosati",
"Privacy policy"
],
"Откройте свой магазин": [
"O'z do'koningizni oching",
"Open your shop"
],
"Откройте свой магазин на Nuqta за пару минут: товары из Telegram, продажи в готовых образах и заказы, которые подтверждает менеджер.": [
"Nuqta'da o'z do'koningizni bir necha daqiqada oching: Telegramdan mahsulotlar, tayyor obrazlarda savdo va menejer tasdiqlaydigan buyurtmalar.",
"Open your shop on Nuqta in a couple of minutes: products from Telegram, sales in ready-made outfits and orders confirmed by a manager."
],
"Откройте свой магазин за пару минут. Ваши вещи попадают в каталог и в готовые образы, которые собирают покупатели, а заказы подтверждает менеджер Nuqta.": [
"O'z do'koningizni bir necha daqiqada oching. Kiyimlaringiz katalogga va xaridorlar yig'adigan tayyor obrazlarga tushadi, buyurtmalarni esa Nuqta menejeri tasdiqlaydi.",
"Open your shop in a couple of minutes. Your items go into the catalog and into the outfits shoppers put together, and a Nuqta manager confirms the orders."
],
"Откройте магазин": [
"Do'kon oching",
"Open your shop"
],
"Войдите через Google и впишите название магазина и контакты. Кабинет продавца откроется сразу.": [
"Google orqali kiring, do'kon nomi va kontaktlarni yozing. Sotuvchi kabineti darhol ochiladi.",
"Sign in with Google and enter your shop name and contacts. The seller cabinet opens right away."
],
"Добавьте товары": [
"Mahsulot qo'shing",
"Add products"
],
"Фото, цены, размеры и остатки в кабинете, списком из таблицы или через Telegram-бот.": [
"Rasm, narx, o'lcham va qoldiqlar kabinetda, jadvaldan ro'yxat bilan yoki Telegram-bot orqali.",
"Photos, prices, sizes and stock in the cabinet, as a list from a spreadsheet or through the Telegram bot."
],
"Nuqta публикует магазин": [
"Nuqta do'konni e'lon qiladi",
"Nuqta publishes the shop"
],
"Мы проверяем магазин и открываем его покупателям. До этого его видите только вы.": [
"Biz do'konni tekshirib, xaridorlarga ochamiz. Ungacha uni faqat siz ko'rasiz.",
"We check the shop and open it to shoppers. Until then only you can see it."
],
"Сколько стоит открыть магазин?": [
"Do'kon ochish qancha turadi?",
"How much does it cost to open a shop?"
],
"Открыть магазин бесплатно. С продаж берётся комиссия {percent}%, а первые {shops} магазинов работают {months} месяца без комиссии.": [
"Do'kon ochish bepul. Savdodan {percent}% komissiya olinadi, birinchi {shops} ta do'kon esa {months} oy komissiyasiz ishlaydi.",
"Opening a shop is free. We take a {percent}% commission on sales, and the first {shops} shops work {months} months with no commission."
],
"Когда покупатели увидят мой магазин?": [
"Xaridorlar do'konimni qachon ko'radi?",
"When will shoppers see my shop?"
],
"Когда Nuqta проверит и опубликует его. Пока магазин не опубликован, вы спокойно добавляете товары, а покупатели его не видят.": [
"Nuqta uni tekshirib, e'lon qilganda. Do'kon e'lon qilinmaguncha bemalol mahsulot qo'shasiz, xaridorlar esa uni ko'rmaydi.",
"When Nuqta checks and publishes it. Until the shop is published you can add products at your own pace, and shoppers don't see it."
],
"Нужен ли свой сайт?": [
"O'z saytim kerakmi?",
"Do I need my own website?"
],
"Нет. Достаточно аккаунта Google, фотографий товара и Instagram или Telegram магазина.": [
"Yo'q. Google akkaunti, mahsulot rasmlari va do'konning Instagram yoki Telegrami yetarli.",
"No. A Google account, product photos and your shop's Instagram or Telegram are enough."
],
"Остались вопросы?": [
"Savollar qoldimi?",
"Still have questions?"
],
"Позвоните или напишите нам: поможем открыть магазин и добавить первые товары.": [
"Qo'ng'iroq qiling yoki yozing: do'kon ochish va birinchi mahsulotlarni qo'shishga yordam beramiz.",
"Call or message us: we'll help you open your shop and add your first products."
],
"Первым {n} магазинам": [
"Birinchi {n} ta do'konga",
"For the first {n} shops"
],
"{n} месяца без комиссии": [
"{n} oy komissiyasiz",
"{n} months with no commission"
],
"Взамен вы рассказываете о Nuqta у себя: {stories} сторис и {posts} пост в месяц и ссылка на Nuqta в шапке профиля.": [
"Buning evaziga Nuqta haqida o'z sahifangizda aytib berasiz: oyiga {stories} ta storis va {posts} ta post hamda profil sarlavhasida Nuqta havolasi.",
"In return you tell your followers about Nuqta: {stories} stories and {posts} post a month, plus a Nuqta link in your profile bio."
],
"После {n} месяцев": [
"{n} oydan keyin",
"After {n} months"
],
"{n}% с продажи": [
"Savdodan {n}%",
"{n}% per sale"
],
"Комиссия берётся с каждой проданной вещи. Открыть магазин бесплатно.": [
"Komissiya har bir sotilgan buyumdan olinadi. Do'kon ochish bepul.",
"The commission is taken on each item sold. Opening a shop is free."
],
"{price} за заказ": [
"Buyurtma uchun {price}",
"{price} per order"
],
"Доставку платит покупатель": [
"Yetkazib berishni xaridor to'laydi",
"The shopper pays for delivery"
],
"Одна доставка на весь заказ, сколько бы магазинов в нём ни было. От {free} доставка для покупателя бесплатная, её оплачивает Nuqta.": [
"Buyurtmada nechta do'kon bo'lmasin, butun buyurtma uchun bitta yetkazib berish. {free} dan boshlab xaridor uchun yetkazib berish bepul, uni Nuqta to'laydi.",
"One delivery for the whole order, however many shops are in it. From {free} delivery is free for the shopper, and Nuqta pays for it."
],
"Условия": [
"Shartlar",
"Terms"
],
"Сколько это стоит": [
"Bu qancha turadi",
"What it costs"
],
"Заказ вы привозите в точку сборки Nuqta за {hours} часа. Возвраты: если вещь не подошла, обратную доставку платит покупатель. Если вещь с браком, платит магазин.": [
"Buyurtmani {hours} soat ichida Nuqta yig'ish punktiga olib kelasiz. Qaytarish: buyum to'g'ri kelmasa, qaytarish yetkazib berishini xaridor to'laydi. Buyum nuqsonli bo'lsa, do'kon to'laydi.",
"You bring the order to the Nuqta drop-off point within {hours} hours. Returns: if an item doesn't fit, the shopper pays for return delivery. If it's faulty, the shop pays."
],
"Без заявки и ожидания": [
"Arizasiz va kutishsiz",
"No application, no waiting"
],
"Откройте магазин прямо сейчас": [
"Do'konni hoziroq oching",
"Open your shop right now"
],
"Магазин и кабинет продавца открываются сразу. Заполняйте профиль, добавляйте товары, фото, размеры и остатки. Покупатели увидят магазин, когда Nuqta его проверит и опубликует.": [
"Do'kon va sotuvchi kabineti darhol ochiladi. Profilni to'ldiring, mahsulot, rasm, o'lcham va qoldiqlarni qo'shing. Nuqta tekshirib, e'lon qilganda xaridorlar do'konni ko'radi.",
"Your shop and seller cabinet open right away. Fill in your profile and add products, photos, sizes and stock. Shoppers will see the shop once Nuqta checks and publishes it."
],
"Кабинет: товары, склад, заказы, отчёт и скидки": [
"Kabinet: mahsulotlar, ombor, buyurtmalar, hisobot va chegirmalar",
"Cabinet: products, stock, orders, reports and discounts"
],
"Своя страница магазина с логотипом и описанием": [
"Logotip va tavsifli o'z do'kon sahifasi",
"Your own shop page with a logo and description"
],
"Заказы приходят в вашу группу в Telegram": [
"Buyurtmalar Telegramdagi guruhingizga keladi",
"Orders arrive in your Telegram group"
],
"Магазин ещё не опубликован. Покупатели его пока не видят.": [
"Do'kon hali e'lon qilinmagan. Xaridorlar uni hozircha ko'rmaydi.",
"The shop isn't published yet. Shoppers can't see it for now."
],
"Магазин открыт, но пока не опубликован.": [
"Do'kon ochilgan, lekin hali e'lon qilinmagan.",
"Your shop is open but not published yet."
],
"Добавляйте товары, остатки и заполняйте профиль. Покупатели увидят магазин и его товары, когда Nuqta проверит и опубликует его.": [
"Mahsulot va qoldiqlarni qo'shing, profilni to'ldiring. Nuqta tekshirib, e'lon qilganda xaridorlar do'kon va uning mahsulotlarini ko'radi.",
"Add products and stock, and fill in your profile. Shoppers will see the shop and its products once Nuqta checks and publishes it."
],
"Нет магазина в Nuqta? Войдите через Google и откройте его здесь же: кабинет откроется сразу.": [
"Nuqta'da do'koningiz yo'qmi? Google orqali kiring va shu yerning o'zida oching: kabinet darhol ochiladi.",
"No shop on Nuqta yet? Sign in with Google and open one right here: the cabinet opens right away."
],
"ждёт публикации": [
"e'lon qilinishini kutmoqda",
"waiting to be published"
],
"Откройте свой магазин за пару минут или позвоните нам: поможем подключиться и ответим на вопросы.": [
"O'z do'koningizni bir necha daqiqada oching yoki bizga qo'ng'iroq qiling: ulanishga yordam beramiz va savollarga javob beramiz.",
"Open your shop in a couple of minutes or give us a call: we'll help you get set up and answer your questions."
],
"Стать продавцом Nuqta": [
"Nuqta sotuvchisi bo'lish",
"Become a Nuqta seller"
],
"Заявка «{shop}» на проверке": [
"«{shop}» arizasi ko'rib chiqilmoqda",
"Your application for «{shop}» is being reviewed"
],
"Администратор Nuqta проверит её и откроет кабинет. Эта страница откроет его сама, когда заявку одобрят.": [
"Nuqta administratori uni tekshirib, kabinetni ochadi. Ariza tasdiqlanganda bu sahifa kabinetni o'zi ochadi.",
"A Nuqta admin will review it and open your cabinet. This page opens it by itself once the application is approved."
],
"Изменить заявку": [
"Arizani o'zgartirish",
"Edit application"
],
"Заявку отклонили": [
"Ariza rad etildi",
"Your application was declined"
],
"Можно исправить данные и отправить заявку ещё раз.": [
"Ma'lumotlarni tuzatib, arizani qayta yuborishingiz mumkin.",
"You can correct the details and apply again."
],
"Заполните заявку. После одобрения здесь откроется кабинет: товары, склад, заказы и отчёт.": [
"Arizani to'ldiring. Tasdiqlangach, shu yerda kabinet ochiladi: tovarlar, ombor, buyurtmalar va hisobot.",
"Fill in the application. Once approved, your cabinet opens here: items, stock, orders and reports."
],
"Название магазина *": [
"Do'kon nomi *",
"Shop name *"
],
"Ваше имя *": [
"Ismingiz *",
"Your name *"
],
"Нужен Instagram или Telegram магазина.": [
"Do'konning Instagram yoki Telegram sahifasi kerak.",
"The shop's Instagram or Telegram is required."
],
"Что продаёте": [
"Nima sotasiz",
"What you sell"
],
"Аккаунт: {email}": [
"Akkaunt: {email}",
"Account: {email}"
],
"Отправляем…": [
"Yuborilmoqda…",
"Sending…"
],
"Отправить заявку": [
"Arizani yuborish",
"Send application"
],
"Заявка отправлена": [
"Ariza yuborildi",
"Application sent"
],
"Нет магазина в Nuqta? Войдите через Google и заполните заявку: после одобрения здесь откроется ваш кабинет.": [
"Nuqta'da do'koningiz yo'qmi? Google orqali kiring va ariza to'ldiring: tasdiqlangach, shu yerda kabinetingiz ochiladi.",
"No shop on Nuqta yet? Sign in with Google and fill in an application: once approved, your cabinet opens here."
],
"Заполните профиль магазина.": [
"Do'kon profilini to'ldiring.",
"Complete your shop profile."
],
"Не хватает: {list}. Покупатели видят это на странице магазина.": [
"Yetishmayapti: {list}. Xaridorlar buni do'kon sahifasida ko'radi.",
"Missing: {list}. Buyers see this on your shop page."
],
"логотип": [
"logotip",
"logo"
],
"описание": [
"tavsif",
"description"
],
"Instagram или Telegram-канал": [
"Instagram yoki Telegram kanal",
"Instagram or Telegram channel"
],
"Обложка": [
"Muqova",
"Cover"
],
"Telegram для связи": [
"Aloqa uchun Telegram",
"Telegram for contact"
],
"Описание магазина": [
"Do'kon tavsifi",
"Shop description"
],
"Что продаёте, для кого, откуда товар, как быстро отправляете": [
"Nima sotasiz, kim uchun, tovar qayerdan, qanchalik tez jo'natasiz",
"What you sell, for whom, where it comes from, how fast you ship"
],
"Страница магазина →": [
"Do'kon sahifasi →",
"Shop page →"
],
"Предпросмотр страницы →": [
"Sahifani oldindan ko'rish →",
"Preview the page →"
],
"Сначала войдите в аккаунт.": [
"Avval akkauntga kiring.",
"Sign in first."
],
"Этот аккаунт уже привязан к магазину.": [
"Bu akkaunt allaqachon do'konga bog'langan.",
"This account already has a shop."
],
"Название магазина: от 2 до 60 символов.": [
"Do'kon nomi: 2 dan 60 belgigacha.",
"Shop name: 2 to 60 characters."
],
"Имя: от 2 до 60 символов.": [
"Ism: 2 dan 60 belgigacha.",
"Name: 2 to 60 characters."
],
"Проверьте номер телефона.": [
"Telefon raqamini tekshiring.",
"Check the phone number."
],
"Проверьте Instagram: только латиница, цифры, точка и _.": [
"Instagramni tekshiring: faqat lotin harflari, raqamlar, nuqta va _.",
"Check Instagram: Latin letters, digits, dot and _ only."
],
"Проверьте Telegram: от 3 до 32 латинских букв, цифр или _.": [
"Telegramni tekshiring: 3 dan 32 tagacha lotin harfi, raqam yoki _.",
"Check Telegram: 3 to 32 Latin letters, digits or _."
],
"Укажите Instagram или Telegram магазина.": [
"Do'konning Instagram yoki Telegram sahifasini kiriting.",
"Enter the shop's Instagram or Telegram."
],
"Описание: не больше 1000 символов.": [
"Tavsif: 1000 belgidan oshmasin.",
"Description: up to 1000 characters."
],
"Комментарий: не больше 500 символов.": [
"Izoh: 500 belgidan oshmasin.",
"Comment: up to 500 characters."
],
"Слишком много заявок за день. Попробуйте завтра.": [
"Bir kunda juda ko'p ariza. Ertaga urinib ko'ring.",
"Too many applications today. Try tomorrow."
],
"Сейчас много заявок. Попробуйте через час.": [
"Hozir arizalar ko'p. Bir soatdan keyin urinib ko'ring.",
"Many applications right now. Try in an hour."
],
"Заявка не найдена или уже одобрена.": [
"Ariza topilmadi yoki allaqachon tasdiqlangan.",
"Application not found or already approved."
],
"Доставка": [
"Yetkazib berish",
"Delivery"
],
"Бесплатно": [
"Bepul",
"Free"
],
"Доставка бесплатная": [
"Yetkazib berish bepul",
"Free delivery"
],
"Добавьте ещё на {sum}, и доставка будет бесплатной": [
"Yana {sum}lik mahsulot qo'shing, yetkazib berish bepul bo'ladi",
"Add {sum} more and delivery is free"
],
"Срок доставки: {min}–{max} дней": [
"Yetkazib berish muddati: {min}–{max} kun",
"Delivery time: {min}–{max} days"
],
"Доставка за {min}–{max} дней": [
"{min}–{max} kunda yetkaziladi",
"Delivered in {min}–{max} days"
],
"Доставка по Ташкенту {fee}, от {free} бесплатно": [
"Toshkent bo'ylab yetkazib berish {fee}, {free}dan bepul",
"Delivery in Tashkent {fee}, free from {free}"
],
"Включая доставку {sum}": [
"Shundan yetkazib berish: {sum}",
"Including delivery {sum}"
],
"Образы недели": [
"Hafta obrazlari",
"Looks of the week"
],
"Готовые луки из вещей разных магазинов. Поменяйте любую вещь и купите весь образ одним заказом.": [
"Turli do'konlar kiyimlaridan tayyor obrazlar. Istalgan kiyimni almashtiring va butun obrazni bitta buyurtmada oling.",
"Ready looks from different shops. Swap any piece and buy the whole look in one order."
],
"Собрать свой": [
"O'zingiz yig'ing",
"Build your own"
],
"Собрать этот образ": [
"Shu obrazni yig'ish",
"Build this look"
],
"{n} {items} · {sum}": [
"{n} {items} · {sum}",
"{n} {items} · {sum}"
],
"Принят": [
"Qabul qilindi",
"Received"
],
"Выкуплен в Китае": [
"Xitoyda sotib olindi",
"Bought in China"
],
"В карго": [
"Kargoda",
"In cargo"
],
"Этапы заказа": [
"Buyurtma bosqichlari",
"Order steps"
],
"в Ташкенте около {date}": [
"Toshkentga taxminan {date}",
"in Tashkent around {date}"
],
"Магазин не найден": [
"Do'kon topilmadi",
"Shop not found"
],
"Магазины": [
"Do'konlar",
"Shops"
],
"Магазин:": [
"Do'kon:",
"Shop:"
],
"{n} вещей в nuqta. Соберите образ с вещами других магазинов и получите всё одним заказом.": [
"nuqta'da {n} ta mahsulot. Boshqa do'konlar kiyimlari bilan obraz yig'ing va hammasini bitta buyurtmada oling.",
"{n} items on nuqta. Build a look with items from other shops and get it all in one order."
],
"У магазина пока нет вещей в продаже.": [
"Do'konda hozircha sotuvdagi mahsulot yo'q.",
"The shop has nothing on sale yet."
],
"Куртка": ["Kurtka", "Jacket"],
"Фото": ["Rasm", "Photo"],
"Худи": ["Xudi", "Hoodie"],
"Рюкзак": ["Ryukzak", "Backpack"],
"Штрихкод": ["Shtrix-kod", "Barcode"],
"Соберите образ из товаров магазина и добавьте его в корзину.": ["Do'kon mahsulotlaridan obraz yig'ing va uni savatga qo'shing.", "Build a look from the store's products and add it to the cart."],
"Извините, некоторых товаров не хватает на складе": ["Kechirasiz, ba'zi mahsulotlar omborda yetarli emas", "Sorry, some items are not available in this quantity"],
"Не удалось отправить заказ. Попробуйте ещё раз.": ["Buyurtmani yuborib bo'lmadi. Qayta urinib ko'ring.", "Couldn't send the order. Please try again."],
"Слишком много заказов за короткое время. Попробуйте позже или напишите нам в Telegram.": ["Qisqa vaqt ichida juda ko'p buyurtma. Keyinroq urinib ko'ring yoki bizga Telegramda yozing.", "Too many orders in a short time. Please try again later or message us on Telegram."],
"Оформить": ["Rasmiylashtirish", "Checkout"],
"Итого:": ["Jami:", "Total:"],
"Посмотреть образ": ["Obrazni ko'rish", "View look"],
"Примерить образ": ["Obrazni kiyib ko'rish", "Try the look on"],
"Примерить: на себе или на манекене": ["Kiyib ko'rish: o'zingizda yoki manekenda", "Try it on: on you or on a mannequin"],
"ИИ наденет вещи из образа на манекен. Своё фото не нужно.": ["Sun'iy intellekt obrazdagi kiyimlarni manekenga kiydiradi. O'z rasmingiz kerak emas.", "AI will dress the mannequin in the look's clothes. No photo of you needed."],
"На ком примерить": ["Kimda kiyib ko'rish", "Who to try it on"],
"На себе": ["O'zingizda", "On you"],
"Своё фото": ["O'z rasmingiz", "Your photo"],
"На манекене": ["Manekenda", "On a mannequin"],
"Без фото": ["Rasmsiz", "No photo"],
"Манекен": ["Maneken", "Mannequin"],
"Вещи образа в полный рост, вместе с обувью": ["Obraz kiyimlari to'liq bo'yda, poyabzal bilan", "The whole look, full length, shoes included"],
"Удобно посмотреть, как вещи сочетаются": ["Kiyimlar bir-biriga qanday mos kelishini ko'rish qulay", "An easy way to see how the pieces go together"],
"Ваше фото никуда не отправляется": ["Rasmingiz hech qayerga yuborilmaydi", "No photo of yours is sent anywhere"],
"Надеть на манекен": ["Manekenga kiydirish", "Dress the mannequin"],
"Образ на манекене": ["Obraz manekenda", "The look on a mannequin"],
"Надеваем образ на манекен…": ["Obrazni manekenga kiydiryapmiz…", "Dressing the mannequin…"],
"Манекен в этом образе": ["Maneken shu obrazda", "The mannequin in this look"],
"На себе или ещё раз": ["O'zingizda yoki yana bir bor", "On you, or once more"],
"Не получилось надеть образ на манекен. Попробуйте ещё раз.": ["Obrazni manekenga kiydirib bo'lmadi. Yana urinib ko'ring.", "Couldn't dress the mannequin. Please try again."],
"Примерить на себе": [
"O'zingizda kiyib ko'ring",
"Try it on yourself"
],
"Загрузите своё фото, и ИИ покажет на вас вещи из образа. Лицо остаётся вашим.": [
"Rasmingizni yuklang, sun'iy intellekt obrazdagi kiyimlarni sizda ko'rsatadi. Yuzingiz o'zgarmaydi.",
"Upload your photo and AI will show the look's clothes on you. Your face stays your own."
],
"Примерка сейчас недоступна.": [
"Hozir kiyib ko'rish mavjud emas.",
"Try-on isn't available right now."
],
"Вы в этом образе": [
"Siz shu obrazda",
"You in this look"
],
"Это картинка от ИИ: посадка и оттенки могут немного отличаться от настоящих вещей.": [
"Bu sun'iy intellekt rasmi: o'lcham va ranglar haqiqiy kiyimlardan biroz farq qilishi mumkin.",
"This is an AI picture: fit and shades may differ a little from the real clothes."
],
"Другое фото": [
"Boshqa rasm",
"Another photo"
],
"Фото в полный рост, лицом к камере": [
"To'liq bo'y rasm, kameraga qarab",
"A full-length photo, facing the camera"
],
"Хороший свет, вы одни в кадре": [
"Yaxshi yorug'lik, kadrda faqat siz",
"Good light, only you in the frame"
],
"Облегающая одежда на фото даёт лучший результат": [
"Rasmda tor kiyim bo'lsa, natija yaxshiroq chiqadi",
"Close-fitting clothes in the photo give the best result"
],
"Выбрать фото": [
"Rasm tanlash",
"Choose a photo"
],
"Не войдут в примерку: {list}": [
"Kiyib ko'rishga kirmaydi: {list}",
"Not included in the try-on: {list}"
],
"Я согласен, что фото отправится в ИИ-сервис только для этой примерки. Мы его не сохраняем.": [
"Rasm faqat shu kiyib ko'rish uchun sun'iy intellekt xizmatiga yuborilishiga roziman. Biz uni saqlamaymiz.",
"I agree that the photo goes to an AI service only for this try-on. We don't keep it."
],
"Ваша примерка": ["Sizning kiyib ko'rishingiz", "Your try-on"],
"Создаём вашу примерку…": ["Kiyib ko'rishingizni tayyorlayapmiz…", "Creating your try-on…"],
"Попробовать ещё раз": ["Yana urinib ko'rish", "Try again"],
"Примерка готовится…": ["Kiyib ko'rish tayyorlanmoqda…", "Try-on in progress…"],
"Примерка готова": ["Kiyib ko'rish tayyor", "Try-on is ready"],
"Прошлая примерка ещё готовится. Новая заменит её.": ["Oldingi kiyib ko'rish hali tayyorlanmoqda. Yangisi uning o'rnini egallaydi.", "Your last try-on is still being made. A new one will replace it."],
"Ждать не нужно: картинка появится под образом, а вы пока можете смотреть товары.": ["Kutish shart emas: rasm obraz ostida paydo bo'ladi, siz esa bu orada mahsulotlarni ko'rishingiz mumkin.", "No need to wait: the picture will appear under the look, and you can keep browsing meanwhile."],
"Не получилось найти лицо на фото, поэтому ИИ мог его изменить. Попробуйте фото, где лицо видно чётче и крупнее.": [
"Rasmda yuz topilmadi, shuning uchun sun'iy intellekt uni o'zgartirgan bo'lishi mumkin. Yuz aniqroq va kattaroq ko'rinadigan rasmni sinab ko'ring.",
"We couldn't find the face in the photo, so the AI may have changed it. Try a photo where your face is clearer and bigger."
],
"Примерить": [
"Kiyib ko'rish",
"Try on"
],
"Слишком много примерок подряд. Попробуйте через 10 минут.": [
"Ketma-ket juda ko'p urinish. 10 daqiqadan keyin qayta urinib ko'ring.",
"Too many try-ons in a row. Please try again in 10 minutes."
],
"Фото слишком большое. Попробуйте другое.": [
"Rasm juda katta. Boshqasini sinab ko'ring.",
"The photo is too large. Please try another."
],
"Не получилось примерить. Попробуйте другое фото или ещё раз.": [
"Kiyib ko'rib bo'lmadi. Boshqa rasm bilan yoki qaytadan urinib ko'ring.",
"The try-on didn't work. Try another photo or try again."
],
"Скидка за {n} {items} (−{p}%)": [
"{n} {items} uchun chegirma (−{p}%)",
"Discount for {n} {items} (−{p}%)"
],
"Добавьте ещё {n} {items}, и скидка на весь заказ будет {p}%": [
"Yana {n} {items} qo'shing, butun buyurtmaga {p}% chegirma bo'ladi",
"Add {n} more {items} to get {p}% off the whole order"
],
"У вас самая большая скидка за количество: {p}%": [
"Sizda miqdor uchun eng katta chegirma: {p}%",
"You have the biggest quantity discount: {p}%"
],
"Чем больше вещей в заказе, тем больше скидка": [
"Buyurtmada narsa qancha ko'p bo'lsa, chegirma shuncha katta",
"The more items in your order, the bigger the discount"
],
"Скидка за количество −{p}%": [
"Miqdor uchun chegirma −{p}%",
"Quantity discount −{p}%"
],
"Скидка образа −{p}%": [
"Obraz chegirmasi −{p}%",
"Look discount −{p}%"
],
"Под заказ": [
"Buyurtma asosida",
"Made to order"
],
"Только доступные к заказу": [
"Faqat buyurtma qilsa bo'ladiganlar",
"Available to order only"
],
"Почему дешевле: мы не берём товар через третьи и четвёртые руки, работаем без перекупщиков и посредников и везём его под заказ, без склада.": [
"Nega arzon: mahsulotni uchinchi-to'rtinchi qo'l orqali olmaymiz, qayta sotuvchilar va vositachilarsiz ishlaymiz va omborsiz, buyurtma asosida olib kelamiz.",
"Why it costs less: we don't buy through third or fourth hands, we work with no resellers or middlemen, and we bring items to order, with no warehouse."
],
"Мы в соцсетях": [
"Ijtimoiy tarmoqlarda",
"Follow us"
],
"Telegram-канал": [
"Telegram kanal",
"Telegram channel"
],
"Telegram-бот": [
"Telegram bot",
"Telegram bot"
],
"Настроить": [
"Sozlash",
"Adjust"
],
"Готово": [
"Tayyor",
"Done"
],
"Без верхней одежды": [
"Ustki kiyimsiz",
"Without outerwear"
],
"Всё в одной панели": [
"Hammasi bitta panelda",
"All in one panel"
],
"Главная фишка": [
"Asosiy imkoniyat",
"The main feature"
],
"Для партнёров и инвесторов": [
"Hamkorlar va investorlar uchun",
"For partners and investors"
],
"Заказ без регистрации и без онлайн-оплаты: менеджер звонит, подтверждает заказ и договаривается о доставке.": [
"Ro'yxatdan o'tmasdan va onlayn to'lovsiz buyurtma: menejer qo'ng'iroq qiladi, buyurtmani tasdiqlaydi va yetkazib berishni kelishadi.",
"Order with no sign-up and no online payment: a manager calls, confirms the order and arranges delivery."
],
"Заказ в четыре шага": [
"To'rt qadamda buyurtma",
"Order in four steps"
],
"Карточка готова": [
"Kartochka tayyor",
"Card is ready"
],
"Каталог пополняется из Telegram": [
"Katalog Telegram orqali to'ldiriladi",
"The catalogue grows from Telegram"
],
"Когда в образе есть куртка или пальто, скидка считается сама, до {n}%. Это повод взять весь образ, а не одну вещь.": [
"Obrazda kurtka yoki palto bo'lsa, chegirma o'zi hisoblanadi, {n}% gacha. Bu bitta narsa emas, butun obrazni olishga sabab.",
"When a look has a jacket or coat, the discount is worked out automatically, up to {n}%. It's a reason to take the whole look, not just one item."
],
"Когда в образе есть куртка или пальто, скидка считается сама. Это повод взять весь образ, а не одну вещь.": [
"Obrazda kurtka yoki palto bo'lsa, chegirma o'zi hisoblanadi. Bu bitta narsa emas, butun obrazni olishga sabab.",
"When a look has a jacket or coat, the discount is worked out automatically. It's a reason to take the whole look, not just one item."
],
"Листайте вниз": [
"Pastga suring",
"Scroll down"
],
"Не каталог вещей, а": [
"Shunchaki narsalar katalogi emas, balki",
"Not a catalogue of items, but"
],
"Не нужно заполнять карточки вручную: всё делается в чате с ботом за несколько нажатий.": [
"Kartochkalarni qo'lda to'ldirish shart emas: hammasi bot bilan chatda bir necha bosishda qilinadi.",
"No filling in product cards by hand: it all happens in a chat with the bot in a few taps."
],
"Образ вместо отдельных вещей": [
"Alohida narsalar o'rniga obraz",
"A look instead of separate items"
],
"Образ собирается за секунды": [
"Obraz bir necha soniyada yig'iladi",
"A look comes together in seconds"
],
"Оставьте заявку или позвоните нам: расскажем, как подключиться, и ответим на вопросы.": [
"Ariza qoldiring yoki bizga qo'ng'iroq qiling: qanday qo'shilishni aytib beramiz va savollarga javob beramiz.",
"Apply or call us: we'll explain how to join and answer your questions."
],
"Оставить заявку": [
"Ariza qoldirish",
"Apply"
],
"Покупатель собирает комплект в конструкторе или берёт готовый лук и добавляет всё в корзину одной кнопкой.": [
"Xaridor konstruktorda to'plam yig'adi yoki tayyor obrazni oladi va hammasini bitta tugma bilan savatga qo'shadi.",
"The shopper builds a set in the builder or takes a ready look and adds it all to the cart with one button."
],
"Почему Nuqta — больше, чем магазин": [
"Nima uchun Nuqta — do'kondan ko'proq",
"Why Nuqta is more than a shop"
],
"Продавец отправляет фото и цену в бот, а ИИ сам заполняет карточку и вырезает вещь без фона для конструктора.": [
"Sotuvchi botga rasm va narxni yuboradi, sun'iy intellekt esa kartochkani o'zi to'ldiradi va konstruktor uchun narsani fonsiz qirqib oladi.",
"The seller sends photos and a price to the bot, and AI fills in the card and cuts the item out of its background for the builder."
],
"Продавцам и партнёрам": [
"Sotuvchilar va hamkorlarga",
"For sellers and partners"
],
"Просто для покупателя": [
"Xaridor uchun oson",
"Easy for shoppers"
],
"Скидка за комплект": [
"To'plam uchun chegirma",
"A discount for the set"
],
"Собрать свой образ": [
"O'z obrazingizni yig'ing",
"Build your own look"
],
"Так работает конструктор «Образ»: покупатель выбирает вещи, сайт сам раскладывает их в один образ и считает скидку. Ниже настоящий образ из товаров магазина.": [
"«Obraz» konstruktori shunday ishlaydi: xaridor narsalarni tanlaydi, sayt ularni o'zi bitta obrazga joylaydi va chegirmani hisoblaydi. Pastda do'kon mahsulotlaridan haqiqiy obraz.",
"This is how the Look builder works: the shopper picks items, and the site lays them out as one look and works out the discount. Below is a real look made from the shop's products."
],
"Товар на сайте и в конструкторе образа": [
"Mahsulot saytda va obraz konstruktorida",
"The item is on the site and in the look builder"
],
"Товар на сайте прямо из Telegram": [
"Mahsulot to'g'ridan-to'g'ri Telegramdan saytga",
"Products go on the site straight from Telegram"
],
"Три языка": [
"Uch til",
"Three languages"
],
"Хотите продавать на Nuqta или стать партнёром?": [
"Nuqtada sotmoqchimisiz yoki hamkor bo'lmoqchimisiz?",
"Want to sell on Nuqta or become a partner?"
],
"Цвета": [
"Ranglar",
"Colours"
],
"Цена": [
"Narx",
"Price"
],
"ваш стиль": [
"sizning uslubingiz",
"your style"
],
"вещей готовы для конструктора образа": [
"ta narsa obraz konstruktoriga tayyor",
"items ready for the look builder"
],
"готовый образ": [
"tayyor obraz",
"a ready look"
],
"максимальная скидка за образ": [
"obraz uchun eng katta chegirma",
"top look discount"
],
"пример": [
"namuna",
"example"
],
"разделов магазина": [
"ta do'kon bo'limi",
"shop sections"
],
"скидка за образ с курткой до {n}%": [
"kurtkali obraz uchun {n}% gacha chegirma",
"up to {n}% off a look with a jacket"
],
"товаров в каталоге": [
"ta mahsulot katalogda",
"products in the catalogue"
],
"целый комплект": [
"butun to'plam",
"a whole set"
],
"О Nuqta": [
"Nuqta haqida",
"About Nuqta"
],
"Для кого Nuqta, что он умеет и как работает для покупателей и продавцов.": [
"Nuqta kim uchun, nimalar qila oladi va xaridorlar hamda sotuvchilar uchun qanday ishlaydi.",
"Who Nuqta is for, what it can do and how it works for shoppers and sellers."
],
"Магазин, где собирают образ целиком": [
"Obrazni to'liq yig'ish mumkin bo'lgan do'kon",
"The store where you build the whole look"
],
"Nuqta — интернет-магазин одежды, аксессуаров и товаров для дома в Узбекистане. Здесь можно не только купить вещь, но и собрать из товаров магазина целый образ и получить на него скидку.": [
"Nuqta — O'zbekistondagi kiyim, aksessuarlar va uy uchun mahsulotlar internet-do'koni. Bu yerda nafaqat narsa sotib olish, balki do'kon mahsulotlaridan to'liq obraz yig'ib, unga chegirma olish ham mumkin.",
"Nuqta is an online store for clothes, accessories and home goods in Uzbekistan. You can buy a single item here, or build a whole look from the store's products and get a discount on it."
],
"Перейти в магазин": [
"Do'konga o'tish",
"Go to the store"
],
"Для кого Nuqta": [
"Nuqta kim uchun",
"Who Nuqta is for"
],
"Покупателям": [
"Xaridorlarga",
"For shoppers"
],
"Тем, кто хочет быстро купить одежду и сразу подобрать к ней остальное: верх, низ, обувь и аксессуары.": [
"Kiyimni tez sotib olib, unga qolganini ham darhol tanlamoqchi bo'lganlar uchun: ust kiyim, shim, poyabzal va aksessuarlar.",
"For people who want to buy clothes quickly and pick everything that goes with them: tops, bottoms, shoes and accessories."
],
"Продавцам": [
"Sotuvchilarga",
"For sellers"
],
"Тем, кто продаёт через Nuqta: товар из Telegram попадает на сайт в несколько нажатий, без ручного заполнения карточек.": [
"Nuqta orqali sotadiganlar uchun: mahsulot Telegramdan saytga bir necha bosishda chiqadi, kartochkani qo'lda to'ldirish shart emas.",
"For people who sell through Nuqta: a product goes from Telegram to the site in a few taps, with no product pages to fill in by hand."
],
"Что умеет Nuqta": [
"Nuqta nimalar qila oladi",
"What Nuqta can do"
],
"Конструктор «Образ»": [
"«Obraz» konstruktori",
"The Look builder"
],
"Выберите куртку, брюки, обувь, верх и аксессуары и сразу увидите, как они выглядят вместе. Весь образ добавляется в корзину одной кнопкой.": [
"Kurtka, shim, poyabzal, ust kiyim va aksessuarlarni tanlang va ular birga qanday ko'rinishini darhol ko'rasiz. Butun obraz savatga bitta tugma bilan qo'shiladi.",
"Pick a jacket, trousers, shoes, a top and accessories and see right away how they look together. The whole look goes into the cart with one button."
],
"Готовые луки": [
"Tayyor obrazlar",
"Ready-made looks"
],
"Выберите, для кого лук, сезон, повод и бюджет, и сайт сам соберёт варианты из товаров магазина. Любую вещь в нём можно заменить.": [
"Kim uchunligini, faslni, sababni va byudjetni tanlang — sayt do'kon mahsulotlaridan o'zi variantlar yig'ib beradi. Undagi istalgan narsani almashtirish mumkin.",
"Choose who it's for, the season, the occasion and the budget, and the site puts together options from the store's products. You can swap any item."
],
"Соберите образ с курткой или пальто, и скидка посчитается сама, до {n}%.": [
"Kurtka yoki paltoli obraz yig'ing — chegirma o'zi hisoblanadi, {n}% gacha.",
"Build a look with a jacket or coat and the discount is applied automatically, up to {n}%."
],
"Соберите образ с курткой или пальто, и скидка посчитается сама.": [
"Kurtka yoki paltoli obraz yig'ing — chegirma o'zi hisoblanadi.",
"Build a look with a jacket or coat and the discount is applied automatically."
],
"Заказ без регистрации": [
"Ro'yxatdan o'tmasdan buyurtma",
"Order without signing up"
],
"Нужны только имя и телефон. Онлайн-оплата не нужна: оплата при получении.": [
"Faqat ism va telefon kerak. Onlayn to'lov shart emas: to'lov yetkazilganda.",
"Only a name and phone number are needed. No online payment: you pay on delivery."
],
"Звонок и доставка": [
"Qo'ng'iroq va yetkazib berish",
"A call and delivery"
],
"После заказа менеджер позвонит, подтвердит заказ и договорится о доставке.": [
"Buyurtmadan so'ng menejer qo'ng'iroq qilib, buyurtmani tasdiqlaydi va yetkazib berishni kelishib oladi.",
"After you order, a manager calls to confirm it and arrange delivery."
],
"Избранное и мои заказы": [
"Saralanganlar va buyurtmalarim",
"Favorites and my orders"
],
"Сохраняйте понравившиеся вещи и смотрите свои заказы в кабинете.": [
"Yoqqan narsalarni saqlang va buyurtmalaringizni kabinetda ko'ring.",
"Save items you like and see your orders in your account."
],
"Три языка и тёмная тема": [
"Uch til va tungi rejim",
"Three languages and a dark theme"
],
"Сайт работает на узбекском, русском и английском, есть светлая и тёмная тема.": [
"Sayt o'zbek, rus va ingliz tillarida ishlaydi, yorug' va tungi rejim bor.",
"The site works in Uzbek, Russian and English, with a light and a dark theme."
],
"Как это работает для покупателей": [
"Xaridorlar uchun qanday ishlaydi",
"How it works for shoppers"
],
"Выберите товары": [
"Mahsulotlarni tanlang",
"Pick products"
],
"В каталоге, через поиск или в конструкторе образа.": [
"Katalogda, qidiruv orqali yoki obraz konstruktorida.",
"In the catalog, with search or in the look builder."
],
"Положите в корзину": [
"Savatga soling",
"Add them to the cart"
],
"Выберите размер и цвет. Скидка за образ видна сразу.": [
"O'lcham va rangni tanlang. Obraz uchun chegirma darhol ko'rinadi.",
"Choose a size and colour. The look discount shows right away."
],
"Оформите заказ": [
"Buyurtma bering",
"Place the order"
],
"Имя, телефон и, если нужно, адрес доставки.": [
"Ism, telefon va kerak bo'lsa, yetkazib berish manzili.",
"Your name, phone and, if needed, a delivery address."
],
"Дождитесь звонка": [
"Qo'ng'iroqni kuting",
"Wait for a call"
],
"Менеджер подтвердит заказ и доставку. Оплата при получении.": [
"Menejer buyurtma va yetkazib berishni tasdiqlaydi. To'lov yetkazilganda.",
"A manager confirms the order and delivery. You pay on delivery."
],
"Как это работает для продавцов": [
"Sotuvchilar uchun qanday ishlaydi",
"How it works for sellers"
],
"Отправьте фото в Telegram-бот": [
"Telegram-botga rasm yuboring",
"Send photos to the Telegram bot"
],
"Пришлите фото товара одним альбомом и напишите цену.": [
"Mahsulot rasmlarini bitta albom qilib yuboring va narxini yozing.",
"Send the product photos as one album and write the price."
],
"Бот заполнит карточку": [
"Bot kartochkani to'ldiradi",
"The bot fills in the product"
],
"Название, категорию и цвета он берёт из фото, а для конструктора вырезает вещь без фона.": [
"Nomi, toifasi va ranglarini rasmdan oladi, konstruktor uchun esa narsani fonsiz qirqib beradi.",
"It takes the name, category and colours from the photos and cuts the item out of its background for the look builder."
],
"Проверьте и поправьте": [
"Tekshiring va tuzating",
"Check and adjust"
],
"Кнопками можно поменять цену, цвета, категорию, фото по цветам, стиль и для кого вещь.": [
"Tugmalar orqali narx, ranglar, toifa, ranglar bo'yicha rasmlar, uslub va kim uchunligini o'zgartirish mumkin.",
"Buttons let you change the price, colours, category, photos per colour, style and who it's for."
],
"Нажмите «✅ На сайт»": [
"«✅ На сайт» tugmasini bosing",
"Tap “✅ На сайт”"
],
"Товар появится в каталоге и в конструкторе образа со всеми цветами.": [
"Mahsulot barcha ranglari bilan katalogda va obraz konstruktorida paydo bo'ladi.",
"The product appears in the catalog and the look builder in all its colours."
],
"Заказы, остатки, скидки за образ и статистика собраны в панели управления магазина.": [
"Buyurtmalar, qoldiqlar, obraz chegirmalari va statistika do'konni boshqarish panelida jamlangan.",
"Orders, stock, look discounts and statistics are all in the store's admin panel."
],
"Посмотрите, что уже есть в Nuqta": [
"Nuqtada nimalar borligini ko'ring",
"See what Nuqta has today"
],
"Собери свой образ — получи скидку до {n}%": [
"O'z obrazingizni yig'ing — {n}% gacha chegirma oling",
"Build your look — get up to {n}% off"
],
"Собери свой образ и получи скидку": [
"O'z obrazingizni yig'ing va chegirma oling",
"Build your look and get a discount"
],
"Скидка для образов с курткой или пальто": [
"Kurtka yoki paltoli obrazlarga chegirma",
"Discount on looks with a jacket or coat"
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
"Выберите вещи, сайт соберёт их в один образ": [
"Narsalarni tanlang, sayt ularni bir obrazga jamlaydi",
"Pick the pieces and the site puts them into one look"
],
"Выбрано": [
"Tanlandi",
"Selected"
],
"Добавить ещё": [
"Yana qo'shish",
"Add more"
],
"Начать": [
"Boshlash",
"Start"
],
"Подобрать стиль": [
"Uslubingizni tanlang",
"Find your style"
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
],
"Образ": [
"Obraz",
"Look"
],
"Подбери себе лук": [
"O'zingizga obraz tanlang",
"Find your look"
],
"Соберите образ из реальных товаров Nuqta и добавьте его в корзину.": [
"Nuqta mahsulotlaridan obraz yig'ing va uni savatga qo'shing.",
"Build a look from real Nuqta products and add it to your cart."
],
"«{old}» заменён на «{new}»": [
"«{old}» o'rniga «{new}» qo'yildi",
"«{old}» replaced with «{new}»"
],
"Убрано: {list}": [
"Olib tashlandi: {list}",
"Removed: {list}"
],
"В образе может быть два верха и по одной вещи остального, а к комплекту — один верх и обувь.": [
"Obrazda ikkita ust kiyim va qolganlaridan bittadan bo'lishi mumkin, to'plamga esa bitta ust kiyim va poyabzal.",
"A look can have two tops and one of everything else; a set goes with one top and shoes."
],
"Образ добавлен в корзину — скидка {sum}": [
"Obraz savatga qo'shildi — chegirma {sum}",
"Look added to cart — {sum} off"
],
"Образ добавлен в корзину": [
"Obraz savatga qo'shildi",
"Look added to cart"
],
"Не удалось загрузить товары": [
"Mahsulotlarni yuklab bo'lmadi",
"Couldn't load products"
],
"Загрузка…": [
"Yuklanmoqda…",
"Loading…"
],
"Попробовать снова": [
"Qayta urinish",
"Try again"
],
"Лук перенесён в конструктор": [
"Obraz konstruktorga o'tkazildi",
"Look moved to the builder"
],
"Можно заменить любую вещь или сразу добавить образ в корзину.": [
"Istalgan narsani almashtirishingiz yoki obrazni darhol savatga qo'shishingiz mumkin.",
"You can swap any item or add the look to your cart right away."
],
"Выберите вещи из каждого раздела, проверьте образ и добавьте его в корзину.": [
"Har bir bo'limdan narsalarni tanlang, obrazni tekshiring va savatga qo'shing.",
"Pick items from each section, check the look and add it to your cart."
],
"Скидки за образ": [
"Obraz uchun chegirmalar",
"Look discounts"
],
"Предпросмотр образа": [
"Obrazni oldindan ko'rish",
"Look preview"
],
"Выберите вещи в разделах": [
"Bo'limlardan narsalarni tanlang",
"Pick items in the sections"
],
"Они появятся здесь": [
"Ular shu yerda paydo bo'ladi",
"They will show up here"
],
"Выбранные товары": [
"Tanlangan mahsulotlar",
"Selected items"
],
"{n} шт.": [
"{n} dona",
"{n} pcs"
],
"Без варианта": [
"Variantsiz",
"No variant"
],
"Убрать {name}": [
"{name}: olib tashlash",
"Remove {name}"
],
"Пока ничего не выбрано.": [
"Hozircha hech narsa tanlanmagan.",
"Nothing selected yet."
],
"Скидка за образ": [
"Obraz uchun chegirma",
"Look discount"
],
"Добавьте ещё {n} {word} — скидка станет {p}%": [
"Yana {n} {word} qo'shing — chegirma {p}% bo'ladi",
"Add {n} more {word} — the discount becomes {p}%"
],
"Не удалось проверить скидку на образ — показана сумма без неё.": [
"Obraz chegirmasini tekshirib bo'lmadi — summa chegirmasiz ko'rsatilgan.",
"Couldn't check the look discount — the total is shown without it."
],
"Добавить образ в корзину": [
"Obrazni savatga qo'shish",
"Add look to cart"
],
"Товары для образа": [
"Obraz uchun mahsulotlar",
"Items for the look"
],
"Пока нет товаров для конструктора. Включите «Available in Outfit Builder» в карточке товара.": [
"Konstruktor uchun hozircha mahsulot yo'q. Mahsulot kartasida «Available in Outfit Builder» ni yoqing.",
"No items for the builder yet. Turn on «Available in Outfit Builder» on the product card."
],
"{title}: назад": [
"{title}: orqaga",
"{title}: back"
],
"{title}: вперёд": [
"{title}: oldinga",
"{title}: forward"
],
"Убрать": [
"Olib tashlash",
"Remove"
],
"Добавить": [
"Qo'shish",
"Add"
],
"{name}: цвет": [
"{name}: rang",
"{name}: colour"
],
"Верхняя одежда": [
"Ustki kiyim",
"Outerwear"
],
"Брюки и джинсы": [
"Shim va jinsilar",
"Pants and jeans"
],
"Комплекты: верх и брюки": [
"To'plamlar: ust va shim",
"Sets: top and pants"
],
"Обувь": [
"Poyabzal",
"Shoes"
],
"Рубашки, футболки, свитера": [
"Ko'ylak, futbolka, sviterlar",
"Shirts, T-shirts, sweaters"
],
"Дополнительно: кепки, сумки, аксессуары": [
"Qo'shimcha: kepka, sumka, aksessuarlar",
"Extras: caps, bags, accessories"
],
"Комплект": [
"To'plam",
"Set"
],
"Верх": [
"Ust kiyim",
"Top"
],
"Брюки": [
"Shim",
"Pants"
],
"Аксессуар": [
"Aksessuar",
"Accessory"
],
"Добавить верхнюю одежду": [
"Ustki kiyim qo'shish",
"Add outerwear"
],
"Добавить аксессуар": [
"Aksessuar qo'shish",
"Add an accessory"
],
"верха с брюками": [
"ust va shim to'plami",
"top-and-pants sets"
],
"рубашек и свитеров": [
"ko'ylak va sviterlar",
"shirts and sweaters"
],
"брюк": [
"shimlar",
"pants"
],
"обуви": [
"poyabzal",
"shoes"
],
"верхней одежды": [
"ustki kiyim",
"outerwear"
],
"аксессуаров": [
"aksessuarlar",
"accessories"
],
"Собери свой лук": [
"O'z obrazingizni yig'ing",
"Build your look"
],
"Сайт подобрал вещи, которые подходят друг к другу по цвету и стилю. Любую вещь можно заменить.": [
"Sayt rangi va uslubi bo'yicha bir-biriga mos narsalarni tanladi. Istalgan narsani almashtirish mumkin.",
"The site picked items that match each other in colour and style. You can swap any item."
],
"Подбор": [
"Tanlash",
"Pick from"
],
"Из всего каталога": [
"Butun katalogdan",
"Whole catalogue"
],
"К моим вещам ({n})": [
"Mening narsalarimga ({n})",
"My items ({n})"
],
"Для кого": [
"Kim uchun",
"For"
],
"Мужчинам": [
"Erkaklarga",
"Men"
],
"Женщинам": [
"Ayollarga",
"Women"
],
"Сезон": [
"Mavsum",
"Season"
],
"{label} · сейчас": [
"{label} · hozir",
"{label} · now"
],
"Повод": [
"Vaziyat",
"Occasion"
],
"Бюджет": [
"Byudjet",
"Budget"
],
"С верхней одеждой": [
"Ustki kiyim bilan",
"With outerwear"
],
"Подходящей верхней одежды для этого сезона, повода и бюджета пока нет, поэтому показываем луки без неё.": [
"Bu mavsum, vaziyat va byudjetga mos ustki kiyim hozircha yo'q, shuning uchun obrazlar usiz ko'rsatilmoqda.",
"There's no matching outerwear for this season, occasion and budget yet, so the looks are shown without it."
],
"Другой лук": [
"Boshqa obraz",
"Another look"
],
"Из чего собран лук": [
"Obraz nimalardan iborat",
"What's in the look"
],
"Выбрать этот лук": [
"Shu obrazni tanlash",
"Choose this look"
],
"Ниже можно выбрать размеры и добавить лук в корзину.": [
"Pastda o'lchamlarni tanlab, obrazni savatga qo'shishingiz mumkin.",
"Below you can pick sizes and add the look to your cart."
],
"Другие варианты": [
"Boshqa variantlar",
"Other options"
],
"Показать лук за {sum}": [
"{sum} lik obrazni ko'rsatish",
"Show the {sum} look"
],
"Заменить": [
"Almashtirish",
"Swap"
],
"Других вещей, которые подходят к этому луку, пока нет.": [
"Bu obrazga mos boshqa narsalar hozircha yo'q.",
"No other items match this look yet."
],
"В этот бюджет лук пока не собирается. Самый недорогой подходящий лук стоит {sum}.": [
"Bu byudjetga obraz hozircha yig'ilmaydi. Eng arzon mos obraz {sum} turadi.",
"No look fits this budget yet. The cheapest matching look costs {sum}."
],
"Показать без ограничения бюджета": [
"Byudjet cheklovisiz ko'rsatish",
"Show without a budget limit"
],
"К выбранным вещам не нашлось подходящего лука. Попробуйте другой повод или уберите одну из вещей.": [
"Tanlangan narsalarga mos obraz topilmadi. Boshqa vaziyatni tanlang yoki narsalardan birini olib tashlang.",
"No look matches the items you picked. Try another occasion or remove one of the items."
],
"Подобрать из всего каталога": [
"Butun katalogdan tanlash",
"Pick from the whole catalogue"
],
"Пока не хватает вещей, чтобы собрать {gender} лук для этого сезона и повода: нет {list}. Можно собрать образ самому ниже.": [
"Bu mavsum va vaziyat uchun {gender} obrazini yig'ishga narsalar yetishmayapti: {list} yo'q. Pastda obrazni o'zingiz yig'ishingiz mumkin.",
"There aren't enough items yet to build a {gender} look for this season and occasion: no {list}. You can build a look yourself below."
],
"женский": [
"ayollar",
"women's"
],
"мужской": [
"erkaklar",
"men's"
],
"Для этого повода лук пока не собирается. Можно собрать образ самому ниже.": [
"Bu vaziyat uchun obraz hozircha yig'ilmaydi. Pastda obrazni o'zingiz yig'ishingiz mumkin.",
"No look can be built for this occasion yet. You can build a look yourself below."
],
"Смарт-классика": [
"Smart klassika",
"Smart classic"
],
"Смарт-кэжуал": [
"Smart casual",
"Smart casual"
],
"Спорт-кэжуал": [
"Sport casual",
"Sport casual"
],
"Кэжуал": [
"Casual",
"Casual"
],
"Классика": [
"Klassika",
"Classic"
],
"Casual": [
"Casual",
"Casual"
],
"Спорт": [
"Sport",
"Sport"
],
"Каждый день": [
"Har kuni",
"Everyday"
],
"Работа": [
"Ish",
"Work"
],
"Той": [
"To'y",
"Wedding"
],
"Свидание": [
"Uchrashuv",
"Date"
],
"Любой бюджет": [
"Istalgan byudjet",
"Any budget"
],
"до 300 тыс.": [
"300 minggacha",
"up to 300k"
],
"до 500 тыс.": [
"500 minggacha",
"up to 500k"
],
"Весна–лето": [
"Bahor–yoz",
"Spring–summer"
],
"Осень–зима": [
"Kuz–qish",
"Autumn–winter"
],
"Новинка": [
"Yangi",
"New"
],
"Хит": [
"Xit",
"Bestseller"
],
"Premium": [
"Premium",
"Premium"
],
"Sale": [
"Chegirma",
"Sale"
],
"Выберите размер": [
"O'lchamni tanlang",
"Choose a size"
],
"Рост, см": [
"Bo'y, sm",
"Height, cm"
],
"Выбрать": [
"Tanlash",
"Choose"
],
"Выберите свой обычный размер. Менеджер уточнит его, когда позвонит.": [
"Odatdagi o'lchamingizni tanlang. Menejer qo'ng'iroq qilganda uni aniqlashtiradi.",
"Choose your usual size. The manager will check it when they call."
],
"Мои размеры": [
"Mening o'lchamlarim",
"My sizes"
],
"Укажите их один раз, и они подставятся во все вещи образа.": [
"Bir marta belgilang, obrazdagi barcha narsalarga o'zi qo'yiladi.",
"Set them once and they fill in for every item in the look."
],
"Укажите размер для всех вещей образа": [
"Obrazdagi barcha narsalar uchun o'lchamni tanlang",
"Choose a size for every item in the look"
],
"Выберите размер у отмеченных товаров, чтобы оформить заказ.": [
"Buyurtma berish uchun belgilangan mahsulotlarning o'lchamini tanlang.",
"Choose a size for the marked items to place your order."
],
"Не у всех товаров выбран размер": [
"Hamma mahsulotlarda o'lcham tanlanmagan",
"Some items have no size yet"
],
"Вернуться в корзину": [
"Savatga qaytish",
"Back to cart"
],
"Ждёт подтверждения": [
"Tasdiqlash kutilmoqda",
"Awaiting confirmation"
],
"Готовится": [
"Tayyorlanmoqda",
"Being prepared"
],
"Готов к отправке": [
"Yetkazishga tayyor",
"Ready to ship"
],
"Отменить заказ": [
"Buyurtmani bekor qilish",
"Cancel order"
],
"Отменить заказ №{n}?": [
"№{n} buyurtma bekor qilinsinmi?",
"Cancel order No. {n}?"
],
"Мы не будем его собирать и звонить по нему. Это действие нельзя отменить.": [
"Biz uni yig'maymiz va u bo'yicha qo'ng'iroq qilmaymiz. Buni ortga qaytarib bo'lmaydi.",
"We won't pack it or call you about it. This can't be undone."
],
"Да, отменить": [
"Ha, bekor qilish",
"Yes, cancel"
],
"Нет, оставить": [
"Yo'q, qolsin",
"No, keep it"
],
"Отменяем…": [
"Bekor qilinmoqda…",
"Cancelling…"
],
"Заказ №{n} отменён": [
"№{n} buyurtma bekor qilindi",
"Order No. {n} is cancelled"
],
"Заказ уже готовится, отменить его можно по телефону {phone}": [
"Buyurtma tayyorlanmoqda, uni {phone} raqami orqali bekor qilish mumkin",
"Your order is already being prepared. To cancel it, call {phone}"
],
"Не удалось отменить заказ. Позвоните нам: {phone}": [
"Buyurtmani bekor qilib bo'lmadi. Bizga qo'ng'iroq qiling: {phone}",
"We couldn't cancel the order. Please call us: {phone}"
],
"Вы отменили этот заказ.": [
"Siz bu buyurtmani bekor qildingiz.",
"You cancelled this order."
],
"Магазин отменил этот заказ.": [
"Do'kon bu buyurtmani bekor qildi.",
"The shop cancelled this order."
],
"Заказ уже в работе. Чтобы отменить его, позвоните: {phone}": [
"Buyurtma ustida ish boshlangan. Uni bekor qilish uchun qo'ng'iroq qiling: {phone}",
"We're already working on this order. To cancel it, call {phone}"
],
"Как продавать на Nuqta: товар из Telegram за минуты, продажи в готовых образах и заказы, которые подтверждает менеджер.": [
"Nuqtada qanday sotish mumkin: mahsulot Telegramdan bir necha daqiqada saytga, tayyor obrazlarda sotuv va menejer tasdiqlaydigan buyurtmalar.",
"How to sell on Nuqta: products from Telegram in minutes, sales in ready-made looks, and orders that a manager confirms."
],
"товаров уже в каталоге": [
"ta mahsulot allaqachon katalogda",
"products already in the catalogue"
],
"Партнёрство": [
"Hamkorlik",
"Partnership"
],
"Продавайте вместе с Nuqta": [
"Nuqta bilan birga soting",
"Sell with Nuqta"
],
"Ваши вещи попадают в каталог и в готовые образы, которые собирают покупатели. Карточку товара делает Telegram-бот, а заказы подтверждает менеджер Nuqta.": [
"Narsalaringiz katalogga va xaridorlar yig'adigan tayyor obrazlarga tushadi. Mahsulot kartasini Telegram-bot tayyorlaydi, buyurtmalarni esa Nuqta menejeri tasdiqlaydi.",
"Your items go into the catalogue and into the ready-made looks that shoppers put together. The Telegram bot makes the product card, and a Nuqta manager confirms the orders."
],
"Стать партнёром": [
"Hamkor bo'lish",
"Become a partner"
],
"Как это работает": [
"Bu qanday ishlaydi",
"How it works"
],
"Ваш магазин": [
"Sizning do'koningiz",
"Your shop"
],
"Покупатели": [
"Xaridorlar",
"Shoppers"
],
"Товар из Telegram": [
"Mahsulot Telegramdan",
"Products from Telegram"
],
"Пришлите фото альбомом и цену. Название, категорию и цвета бот заполнит сам, вы только проверяете.": [
"Rasmlarni albom qilib va narxini yuboring. Nomi, toifasi va ranglarini bot o'zi to'ldiradi, siz faqat tekshirasiz.",
"Send the photos as an album with the price. The bot fills in the name, category and colours, and you just check them."
],
"Фото без фона": [
"Fonsiz rasm",
"Photos without a background"
],
"Бот вырезает вещь из фото, чтобы она встала в конструктор образа рядом с другими.": [
"Bot narsani rasmdan qirqib oladi, shunda u obraz konstruktorida boshqalar yonida turadi.",
"The bot cuts the item out of the photo so it can sit next to others in the look builder."
],
"Продажи в образах": [
"Obrazlarda sotuv",
"Sales in looks"
],
"Покупатели собирают образ из вещей разных разделов и получают скидку за комплект, поэтому берут сразу несколько вещей.": [
"Xaridorlar turli bo'limlardagi narsalardan obraz yig'adi va to'plam uchun chegirma oladi, shuning uchun bir nechta narsani birdan oladi.",
"Shoppers build a look from items in different sections and get a discount for the set, so they buy several items at once."
],
"Примерка с ИИ": [
"Sun'iy intellekt bilan kiyib ko'rish",
"AI try-on"
],
"Покупатель может примерить образ на своём фото прямо на сайте.": [
"Xaridor obrazni o'z rasmida to'g'ridan-to'g'ri saytda kiyib ko'rishi mumkin.",
"Shoppers can try a look on their own photo right on the site."
],
"Ваши товары видят на узбекском, русском и английском.": [
"Mahsulotlaringizni o'zbek, rus va ingliz tillarida ko'rishadi.",
"Your products are seen in Uzbek, Russian and English."
],
"Заказы подтверждает менеджер": [
"Buyurtmalarni menejer tasdiqlaydi",
"A manager confirms orders"
],
"Покупатель оставляет имя и телефон, менеджер Nuqta звонит, подтверждает заказ и договаривается о доставке.": [
"Xaridor ismi va telefonini qoldiradi, Nuqta menejeri qo'ng'iroq qilib, buyurtmani tasdiqlaydi va yetkazib berishni kelishib oladi.",
"The shopper leaves a name and phone number, and a Nuqta manager calls, confirms the order and arranges delivery."
],
"Что вы получаете": [
"Siz nimaga ega bo'lasiz",
"What you get"
],
"Магазин, который продаёт вещи образами": [
"Narsalarni obraz bilan sotadigan do'kon",
"A shop that sells items as looks"
],
"Оставьте заявку": [
"Ariza qoldiring",
"Get in touch"
],
"Позвоните или напишите нам и расскажите, что вы продаёте.": [
"Bizga qo'ng'iroq qiling yoki yozing va nima sotishingizni aytib bering.",
"Call or write to us and tell us what you sell."
],
"Обсудим условия": [
"Shartlarni kelishamiz",
"We agree the terms"
],
"Договоримся об ассортименте, ценах и доставке.": [
"Assortiment, narxlar va yetkazib berish haqida kelishib olamiz.",
"We agree on the range, prices and delivery."
],
"Добавьте товары через бот": [
"Mahsulotlarni bot orqali qo'shing",
"Add products through the bot"
],
"Фото и цена в чате, проверка кнопками и «✅ На сайт».": [
"Chatda rasm va narx, tugmalar bilan tekshiruv va «✅ На сайт».",
"Photos and price in the chat, a check with the buttons, then «✅ На сайт»."
],
"Ваши вещи продаются": [
"Narsalaringiz sotiladi",
"Your items sell"
],
"Покупатели находят их в каталоге и в образах, а менеджер подтверждает каждый заказ.": [
"Xaridorlar ularni katalogda va obrazlarda topadi, menejer esa har bir buyurtmani tasdiqlaydi.",
"Shoppers find them in the catalogue and in looks, and a manager confirms every order."
],
"Четыре шага до первых продаж": [
"Birinchi sotuvgacha to'rt qadam",
"Four steps to your first sales"
],
"Кому подходит": [
"Kimga mos keladi",
"Who it suits"
],
"Разделы, где ждут ваши товары": [
"Mahsulotlaringizni kutayotgan bo'limlar",
"Sections waiting for your products"
],
"Вот какие разделы уже есть в магазине.": [
"Do'konda allaqachon mavjud bo'limlar.",
"These are the sections the shop already has."
],
"Сколько стоит подключение?": [
"Ulanish qancha turadi?",
"How much does joining cost?"
],
"Условия обсуждаем с каждым продавцом лично. Позвоните или напишите нам.": [
"Shartlarni har bir sotuvchi bilan alohida kelishamiz. Bizga qo'ng'iroq qiling yoki yozing.",
"We agree terms with each seller in person. Call or write to us."
],
"Нужен ли свой сайт или магазин?": [
"O'z saytingiz yoki do'koningiz kerakmi?",
"Do I need my own website or shop?"
],
"Нет. Достаточно Telegram и фотографий товара.": [
"Yo'q. Telegram va mahsulot rasmlari yetarli.",
"No. Telegram and photos of the product are enough."
],
"Какие фото нужны?": [
"Qanday rasmlar kerak?",
"What photos do I need?"
],
"Несколько фото товара одним альбомом. Вещь без фона для конструктора бот вырежет сам.": [
"Mahsulotning bir nechta rasmi bitta albomda. Konstruktor uchun fonsiz narsani bot o'zi qirqib oladi.",
"A few photos of the product in one album. The bot cuts the item out of its background for the builder itself."
],
"Как платят покупатели?": [
"Xaridorlar qanday to'laydi?",
"How do shoppers pay?"
],
"При получении. Онлайн-оплаты на сайте нет, менеджер подтверждает заказ звонком.": [
"Qabul qilganda. Saytda onlayn to'lov yo'q, menejer buyurtmani qo'ng'iroq orqali tasdiqlaydi.",
"On delivery. There is no online payment on the site; a manager confirms the order by phone."
],
"Вопросы": [
"Savollar",
"Questions"
],
"Частые вопросы продавцов": [
"Sotuvchilarning ko'p beriladigan savollari",
"Sellers' frequent questions"
],
"Станьте партнёром Nuqta": [
"Nuqta hamkori bo'ling",
"Become a Nuqta partner"
],
"Позвоните или напишите нам: расскажем, как подключиться, и ответим на вопросы.": [
"Bizga qo'ng'iroq qiling yoki yozing: qanday ulanishni aytib beramiz va savollarga javob beramiz.",
"Call or write to us: we'll explain how to join and answer your questions."
],
"Подробнее о Nuqta": [
"Nuqta haqida batafsil",
"More about Nuqta"
],
"Всё о партнёрстве": [
"Hamkorlik haqida batafsil",
"All about partnership"
],
"Получать этапы в Telegram": [
  "Bosqichlarni Telegramda olish",
  "Get order updates in Telegram",
],
"Открываем Telegram…": [
  "Telegram ochilmoqda…",
  "Opening Telegram…",
],
"Не получилось подключить Telegram. Попробуйте ещё раз чуть позже.": [
  "Telegramni ulab bo'lmadi. Birozdan keyin qayta urinib ko'ring.",
  "Couldn't connect Telegram. Please try again a bit later.",
],
"Промокод": [
"Promokod",
"Promo code"
],
"Применить": [
"Qo'llash",
"Apply"
],
"Проверяем…": [
"Tekshirilmoqda…",
"Checking…"
],
"Убрать промокод": [
"Promokodni olib tashlash",
"Remove promo code"
],
"Такого промокода нет или он уже не действует.": [
"Bunday promokod yo'q yoki u endi amal qilmaydi.",
"This promo code doesn't exist or has expired."
],
"Этот промокод для вещей магазина «{shop}», их нет в корзине.": [
"Bu promokod «{shop}» do'koni mahsulotlari uchun, ular savatda yo'q.",
"This code is for items from «{shop}», and there are none in your cart."
],
"Скидка {percent}% на вещи магазина «{shop}»: −{sum}": [
"«{shop}» do'koni mahsulotlariga {percent}% chegirma: −{sum}",
"{percent}% off items from «{shop}»: −{sum}"
],
"У вещей магазина «{shop}» уже есть скидка больше, промокод её не увеличит.": [
"«{shop}» do'koni mahsulotlarida allaqachon kattaroq chegirma bor, promokod uni oshirmaydi.",
"Items from «{shop}» already have a bigger discount; the code won't add to it."
],
"Этот промокод не подходит к вещам в корзине. Уберите его и оформите заказ ещё раз.": [
"Bu promokod savatdagi mahsulotlarga mos emas. Uni olib tashlab, buyurtmani qayta rasmiylashtiring.",
"This code doesn't fit the items in your cart. Remove it and place the order again."
],
"Промокод уже не действует. Мы его убрали, оформите заказ ещё раз.": [
"Promokod endi amal qilmaydi. Biz uni olib tashladik, buyurtmani qayta rasmiylashtiring.",
"The promo code has expired. We removed it; please place the order again."
],
"Кабинет продавца — Nuqta": ["Sotuvchi kabineti — Nuqta", "Seller cabinet — Nuqta"],
"Кабинет продавца": ["Sotuvchi kabineti", "Seller cabinet"],
"Аккаунт {email} не привязан к магазину. Обратитесь к администратору Nuqta, чтобы он добавил эту почту.": ["{email} akkaunti do'konga bog'lanmagan. Bu pochtani qo'shishi uchun Nuqta administratoriga murojaat qiling.", "The account {email} isn't linked to a shop. Ask the Nuqta admin to add this email."],
"Выйти": ["Chiqish", "Sign out"],
"Магазин приостановлен администратором. Товары не видны покупателям.": ["Do'kon administrator tomonidan to'xtatilgan. Mahsulotlar xaridorlarga ko'rinmaydi.", "The shop has been paused by the admin. Buyers can't see its products."],
"Меню": ["Menyu", "Menu"],
"Открыть магазин →": ["Do'konni ochish →", "Open the shop →"],
"Почта": ["Pochta", "Email"],
"Пароль": ["Parol", "Password"],
"Войти": ["Kirish", "Sign in"],
"Доступ открывает администратор Nuqta после привязки вашей почты к магазину.": ["Kirishni Nuqta administratori pochtangizni do'konga bog'lagandan keyin ochadi.", "The Nuqta admin opens access after linking your email to the shop."],
"Фильтр": ["Saralash", "Filter"],
"В работе": ["Jarayonda", "In progress"],
"Все": ["Hammasi", "All"],
"Передан на склад": ["Omborga topshirildi", "Handed to the warehouse"],
"Новых заказов: {count}. Подтвердите их и привезите вещи в точку сборки в течение 24 часов.": ["Yangi buyurtmalar: {count}. Ularni tasdiqlang va mahsulotlarni 24 soat ichida yig'ish punktiga olib keling.", "New orders: {count}. Confirm them and bring the items to the assembly point within 24 hours."],
"Заказов нет": ["Buyurtmalar yo'q", "No orders"],
"Отмечено: покупатель оплатил": ["Belgilandi: xaridor to'ladi", "Marked: the buyer has paid"],
"Отметка об оплате снята": ["To'lov belgisi olib tashlandi", "Payment mark removed"],
"Что случилось? Например: нет размера M, будет через 3 дня": ["Nima bo'ldi? Masalan: M o'lcham yo'q, 3 kundan keyin bo'ladi", "What happened? For example: no size M, back in 3 days"],
"Заказ #{number}": ["Buyurtma #{number}", "Order #{number}"],
"скидка −{sum}": ["chegirma −{sum}", "discount −{sum}"],
"Итого: {sum}": ["Jami: {sum}", "Total: {sum}"],
"Комиссия {percent}%: −{sum} · вам {payout}": ["Komissiya {percent}%: −{sum} · sizga {payout}", "Commission {percent}%: −{sum} · you get {payout}"],
"Покупатель:": ["Xaridor:", "Buyer:"],
"Ваш комментарий:": ["Sizning izohingiz:", "Your note:"],
"Оплачено": ["To'langan", "Paid"],
"снять отметку": ["belgini olib tashlash", "remove the mark"],
"Покупатель заплатил вам?": ["Xaridor sizga to'ladimi?", "Did the buyer pay you?"],
"Способ оплаты": ["To'lov usuli", "Payment method"],
"Наличные": ["Naqd pul", "Cash"],
"Перевод на карту": ["Kartaga o'tkazma", "Card transfer"],
"Банковский перевод": ["Bank o'tkazmasi", "Bank transfer"],
"Другое": ["Boshqa", "Other"],
"Подтвердить": ["Tasdiqlash", "Confirm"],
"Вернуть в «Подтверждён»": ["«Tasdiqlandi» holatiga qaytarish", "Back to «Confirmed»"],
"Аккаунт с такой почтой не найден. Пусть продавец сначала зарегистрируется на сайте.": ["Bunday pochtali akkaunt topilmadi. Sotuvchi avval saytda ro'yxatdan o'tsin.", "No account with this email. The seller should sign up on the site first."],
"Заказ отменён, статус менять нельзя.": ["Buyurtma bekor qilingan, holatini o'zgartirib bo'lmaydi.", "The order is cancelled; its status can't be changed."],
"Часть заказа не найдена.": ["Buyurtma qismi topilmadi.", "Order part not found."],
"Остаток этого товара ведётся по размерам: измените его на странице «Склад».": ["Bu mahsulot qoldig'i o'lchamlar bo'yicha yuritiladi: uni «Ombor» sahifasida o'zgartiring.", "This product's stock is kept by size: change it on the «Stock» page."],
"Остаток должен быть от 0 до 100 000.": ["Qoldiq 0 dan 100 000 gacha bo'lishi kerak.", "Stock must be from 0 to 100,000."],
"Продавец не найден.": ["Sotuvchi topilmadi.", "Seller not found."],
"Такой адрес магазина уже занят.": ["Bunday do'kon manzili band.", "This shop address is already taken."],
"Такой префикс артикула уже занят.": ["Bunday artikul prefiksi band.", "This SKU prefix is already taken."],
"Суммы в таблице указаны в сумах.": ["Jadvaldagi summalar so'mda.", "Amounts in the table are in UZS."],
"Нет доступа.": ["Ruxsat yo'q.", "No access."],
"Столько нет на складе.": ["Omborda buncha yo'q.", "Not that many in stock."],
"У товара нет такого размера.": ["Mahsulotda bunday o'lcham yo'q.", "The product has no such size."],
"У товара нет такого цвета.": ["Mahsulotda bunday rang yo'q.", "The product has no such colour."],
"Причина не подходит: приход только добавляет, продажа только убирает.": ["Sabab mos emas: kirim faqat qo'shadi, sotuv faqat ayiradi.", "Wrong reason: an arrival only adds, a sale only takes away."],
"Количество должно быть от 1 до 10 000.": ["Soni 1 dan 10 000 gacha bo'lishi kerak.", "Quantity must be from 1 to 10,000."],
"Выберите, как оплатили.": ["Qanday to'langanini tanlang.", "Choose how it was paid."],
"Заказ отменён.": ["Buyurtma bekor qilingan.", "The order is cancelled."],
"За один раз можно загрузить до 300 строк.": ["Bir martada 300 tagacha qator yuklash mumkin.", "You can upload up to 300 rows at a time."],
"Товар скрыт": ["Mahsulot yashirildi", "Product hidden"],
"Товар на сайте": ["Mahsulot saytda", "Product is on the site"],
"Товары и остатки": ["Mahsulotlar va qoldiqlar", "Products and stock"],
"Добавить товар": ["Mahsulot qo'shish", "Add product"],
"Название или артикул…": ["Nomi yoki artikul…", "Name or SKU…"],
"Только скрытые": ["Faqat yashirinlar", "Hidden only"],
"Товаров пока нет. Нажмите «Добавить товар».": ["Hozircha mahsulot yo'q. «Mahsulot qo'shish» tugmasini bosing.", "No products yet. Press «Add product»."],
"Название": ["Nomi", "Name"],
"Артикул": ["Artikul", "SKU"],
"Остаток": ["Qoldiq", "Stock"],
"На сайте": ["Saytda", "On the site"],
"{count} шт. по размерам": ["o'lchamlar bo'yicha {count} dona", "{count} pcs by size"],
"Скрыть": ["Yashirish", "Hide"],
"Да": ["Ha", "Yes"],
"Скрыт": ["Yashirin", "Hidden"],
"Изменить": ["O'zgartirish", "Edit"],
"Остаток сохранён": ["Qoldiq saqlandi", "Stock saved"],
"Предупреждать, когда остаётся столько штук или меньше:": ["Shuncha dona yoki undan kam qolganda ogohlantirish:", "Warn me when this many pieces or fewer are left:"],
"Введите число от 0 до 1000": ["0 dan 1000 gacha son kiriting", "Enter a number from 0 to 1000"],
"Предупреждение при остатке {count} шт. и меньше": ["Qoldiq {count} dona va undan kam bo'lganda ogohlantiriladi", "You'll be warned at {count} pcs or fewer"],
"Склад": ["Ombor", "Stock"],
"Остатки": ["Qoldiqlar", "Stock levels"],
"Заканчивается товаров на сайте: {count}. Пополните остаток или скройте товар, чтобы покупатель не заказал то, чего нет.": ["Saytda tugayotgan mahsulotlar: {count}. Xaridor yo'q narsani buyurtma qilmasligi uchun qoldiqni to'ldiring yoki mahsulotni yashiring.", "Products running low on the site: {count}. Restock them or hide them so buyers don't order what you don't have."],
"Поиск по названию или артикулу": ["Nomi yoki artikul bo'yicha qidirish", "Search by name or SKU"],
"Только заканчивается": ["Faqat tugayotganlar", "Running low only"],
"Порог: {count} шт.": ["Chegara: {count} dona", "Threshold: {count} pcs"],
"Всего хватает": ["Hammasi yetarli", "Everything is in stock"],
"Всё, что нужно": ["Kerakli hamma narsa", "Everything you need"],
"Горящая распродажа": ["Qaynoq chegirma", "Flash sale"],
"Товаров нет": ["Mahsulotlar yo'q", "No products"],
"всего {count} шт.": ["jami {count} dona", "{count} pcs in total"],
"скрыт": ["yashirin", "hidden"],
"Пересчёт": ["Qayta sanash", "Recount"],
"Остаток по размерам ещё не заведён. Нажмите «Пересчёт» и впишите, сколько штук каждого размера и цвета лежит у вас.": ["O'lchamlar bo'yicha qoldiq hali kiritilmagan. «Qayta sanash» tugmasini bosing va har bir o'lcham va rangdan nechta borligini yozing.", "Stock by size isn't set up yet. Press «Recount» and enter how many of each size and colour you have."],
"Без размера": ["O'lchamsiz", "No size"],
"мало": ["kam", "low"],
"Убавить {option}": ["Kamaytirish: {option}", "Remove {option}"],
"Добавить {option}": ["Qo'shish: {option}", "Add {option}"],
"Всего осталось {count} шт.": ["Jami {count} dona qoldi", "{count} pcs left in total"],
"Количество: целое число от 1": ["Soni: 1 dan boshlab butun son", "Quantity: a whole number from 1"],
"{option}: теперь {count} шт.": ["{option}: endi {count} dona", "{option}: now {count} pcs"],
"Причина": ["Sabab", "Reason"],
"Приход": ["Kirim", "Arrival"],
"Возврат": ["Qaytarish", "Return"],
"Продажа в своём магазине": ["O'z do'konimda sotuv", "Sale in my own shop"],
"Продажа в Instagram": ["Instagramda sotuv", "Sale on Instagram"],
"Списание (брак, потеря)": ["Hisobdan chiqarish (brak, yo'qotish)", "Write-off (defect, loss)"],
"Сколько штук": ["Necha dona", "How many pieces"],
"Комментарий (необязательно)": ["Izoh (ixtiyoriy)", "Note (optional)"],
"Отмена": ["Bekor qilish", "Cancel"],
"Везде нужно целое число от 0": ["Hamma joyda 0 dan boshlab butun son kerak", "Every field needs a whole number from 0"],
"Пересчёт сохранён: всего {count} шт.": ["Qayta sanash saqlandi: jami {count} dona", "Recount saved: {count} pcs in total"],
"Пересчёт: {name}": ["Qayta sanash: {name}", "Recount: {name}"],
"Впишите, сколько штук лежит у вас сейчас. Остаток на сайте станет суммой: {sum} шт. (было {was}).": ["Hozir sizda nechta borligini yozing. Saytdagi qoldiq ularning yig'indisi bo'ladi: {sum} dona (avval {was} edi).", "Enter how many you have right now. The stock on the site becomes the total: {sum} pcs (was {was})."],
"Изменений пока нет": ["Hozircha o'zgarishlar yo'q", "No changes yet"],
"сайт": ["sayt", "site"],
"вы": ["siz", "you"],
"другой сотрудник или Nuqta": ["boshqa xodim yoki Nuqta", "another staff member or Nuqta"],
"Когда": ["Qachon", "When"],
"Товар": ["Mahsulot", "Product"],
"Изменение": ["O'zgarish", "Change"],
"Кто": ["Kim", "Who"],
"Продажа в магазине": ["Do'konda sotuv", "Sale in the shop"],
"Списание": ["Hisobdan chiqarish", "Write-off"],
"Заказ на сайте": ["Saytdagi buyurtma", "Order on the site"],
"Отмена заказа": ["Buyurtma bekor qilindi", "Order cancelled"],
"Заказ снова открыт": ["Buyurtma qayta ochildi", "Order reopened"],
"нет названия": ["nomi yo'q", "no name"],
"нет цены": ["narxi yo'q", "no price"],
"цена или остаток не число": ["narx yoki qoldiq son emas", "price or stock is not a number"],
"артикул: только латинские буквы, цифры и дефис": ["artikul: faqat lotin harflari, raqamlar va defis", "SKU: Latin letters, digits and hyphens only"],
"такой артикул уже есть": ["bunday artikul allaqachon bor", "this SKU already exists"],
"ссылка не на пост Instagram": ["havola Instagram postiga emas", "the link is not an Instagram post"],
"нет такой категории": ["bunday kategoriya yo'q", "no such category"],
"нужна категория: укажите в строке или выберите выше": ["kategoriya kerak: qatorda yozing yoki yuqorida tanlang", "a category is needed: put it in the row or choose one above"],
"строка не подошла": ["qator mos kelmadi", "the row didn't fit"],
"В файле нет колонок: {columns}. Скачайте шаблон.": ["Faylda ustunlar yo'q: {columns}. Shablonni yuklab oling.", "The file has no columns: {columns}. Download the template."],
"В файле нет строк с товарами": ["Faylda mahsulotli qatorlar yo'q", "The file has no product rows"],
"Не получилось прочитать файл. Сохраните его как .xlsx или .csv.": ["Faylni o'qib bo'lmadi. Uni .xlsx yoki .csv qilib saqlang.", "Couldn't read the file. Save it as .xlsx or .csv."],
"Добавлено товаров: {count}": ["Qo'shilgan mahsulotlar: {count}", "Products added: {count}"],
"Не добавлено строк: {count}": ["Qo'shilmagan qatorlar: {count}", "Rows not added: {count}"],
"Загрузка списком": ["Ro'yxat bilan yuklash", "Bulk upload"],
"Категория, если в строке не указана": ["Kategoriya, agar qatorda ko'rsatilmagan bo'lsa", "Category, if the row doesn't give one"],
"Не выбрана": ["Tanlanmagan", "Not chosen"],
"Сразу показать на сайте (товары с ценой)": ["Darhol saytda ko'rsatish (narxi bor mahsulotlar)", "Show on the site right away (products with a price)"],
"Без галочки товары появятся скрытыми в разделе {link}: проверьте фото и цену и включите их сами.": ["Belgi qo'yilmasa, mahsulotlar {link} bo'limida yashirin holda paydo bo'ladi: rasm va narxni tekshirib, ularni o'zingiz yoqing.", "Without the tick, products appear hidden under {link}: check the photos and price and switch them on yourself."],
"Файл Excel или CSV": ["Excel yoki CSV fayl", "Excel or CSV file"],
"Одна строка — один товар. Нужны колонки «Название» и «Цена». Размеры и цвета через запятую, фото — ссылками через пробел. До 300 строк за раз.": ["Bir qator — bitta mahsulot. «Nomi» va «Narx» ustunlari kerak. O'lcham va ranglar vergul bilan, rasmlar — bo'sh joy bilan ajratilgan havolalar. Bir martada 300 tagacha qator.", "One row is one product. You need the columns «Name» and «Price». Sizes and colours separated by commas, photos as links separated by spaces. Up to 300 rows at a time."],
"Выбрать файл": ["Faylni tanlash", "Choose file"],
"Шаблон": ["Shablon", "Template"],
"Размеры": ["O'lchamlar", "Sizes"],
"Добавить {count} товаров": ["{count} ta mahsulot qo'shish", "Add {count} products"],
"Ссылки на посты Instagram": ["Instagram postlariga havolalar", "Instagram post links"],
"Вставьте ссылки на посты, по одной в строке. Для каждой появится скрытый черновик со ссылкой на пост: допишите название и цену, добавьте фото и включите товар.": ["Postlarga havolalarni har qatorga bittadan qo'ying. Har biri uchun post havolasi bilan yashirin qoralama paydo bo'ladi: nomi va narxini yozing, rasm qo'shing va mahsulotni yoqing.", "Paste post links, one per line. Each becomes a hidden draft with the post link: add the name, price and photos, then switch the product on."],
"Ссылки": ["Havolalar", "Links"],
"Найдено ссылок: {count}": ["Topilgan havolalar: {count}", "Links found: {count}"],
"Выберите категорию выше.": ["Yuqorida kategoriyani tanlang.", "Choose a category above."],
"Создать черновики": ["Qoralamalar yaratish", "Create drafts"],
"Добавлено: {count}.": ["Qo'shildi: {count}.", "Added: {count}."],
"Не добавлено строк: {count} (подсвечены красным).": ["Qo'shilmagan qatorlar: {count} (qizil bilan belgilangan).", "Rows not added: {count} (highlighted in red)."],
"Ошибок нет.": ["Xatolar yo'q.", "No errors."],
"Открыть товары": ["Mahsulotlarni ochish", "Open products"],
"Отчёт": ["Hisobot", "Report"],
"{count} дн.": ["{count} kun", "{count} days"],
"осталось бесплатного периода, до {date}. Потом комиссия Nuqta {percent}% с продаж.": ["bepul davr qoldi, {date} gacha. Keyin Nuqta komissiyasi sotuvlardan {percent}%.", "of the free period left, until {date}. After that Nuqta's commission is {percent}% of sales."],
"Бесплатный период закончился {date}. Комиссия {percent}%.": ["Bepul davr {date} da tugadi. Komissiya {percent}%.", "The free period ended on {date}. Commission {percent}%."],
"С {date} по сегодня.": ["{date} dan bugungacha.", "From {date} to today."],
"Просмотры товаров": ["Mahsulot ko'rishlari", "Product views"],
"Показы в образах": ["Obrazlarda ko'rsatilishi", "Shown in looks"],
"Сколько раз ваши вещи были в подобранных образах": ["Mahsulotlaringiz tanlangan obrazlarda necha marta bo'lgani", "How many times your items were in suggested looks"],
"Сохранили образ": ["Obrazni saqlashdi", "Looks saved"],
"Покупатели сохранили образ с вашей вещью": ["Xaridorlar mahsulotingiz bor obrazni saqlashdi", "Buyers saved a look with your item"],
"ещё отменено: {count}": ["yana bekor qilingan: {count}", "also cancelled: {count}"],
"Продано вещей": ["Sotilgan mahsulotlar", "Items sold"],
"{percent}% от просмотров": ["ko'rishlarning {percent}%", "{percent}% of views"],
"Выручка": ["Tushum", "Revenue"],
"Товаров на сайте": ["Saytdagi mahsulotlar", "Products on the site"],
"{n} из {total}": ["{total} tadan {n} ta", "{n} of {total}"],
"Лучшие товары": ["Eng yaxshi mahsulotlar", "Top products"],
"Пока нет просмотров и заказов": ["Hozircha ko'rishlar va buyurtmalar yo'q", "No views or orders yet"],
"Просмотры": ["Ko'rishlar", "Views"],
"В образах": ["Obrazlarda", "In looks"],
"Продано": ["Sotildi", "Sold"],
"Просмотры и показы в образах считаются с момента запуска этого отчёта.": ["Ko'rishlar va obrazlarda ko'rsatilishlar ushbu hisobot ishga tushgan paytdan boshlab hisoblanadi.", "Views and look appearances are counted from when this report was launched."],
"Деньги": ["Pul", "Money"],
"Это магазин Nuqta, расчётов с ним нет.": ["Bu Nuqta do'koni, u bilan hisob-kitob yo'q.", "This is a Nuqta shop; there are no settlements with it."],
"До {date} у вас пробный период: покупатели платят вам напрямую, на ваш Payme, Click или наличными, и комиссии нет.": ["{date} gacha sizda sinov davri: xaridorlar sizga to'g'ridan-to'g'ri Payme, Click orqali yoki naqd to'laydi, komissiya yo'q.", "Until {date} you are on a trial: buyers pay you directly, by Payme, Click or cash, and there is no commission."],
"Отмечайте оплату кнопкой «Оплачено» в заказе. Эта страница откроется, когда закончится пробный период.": ["To'lovni buyurtmadagi «To'langan» tugmasi bilan belgilang. Bu sahifa sinov davri tugagach ochiladi.", "Mark payments with the «Paid» button in the order. This page opens when the trial ends."],
"Комиссия Nuqta: {rate}. Ставка фиксируется в заказе в день покупки. Деньги за заказ становятся вашими, когда покупатель получил весь заказ.": ["Nuqta komissiyasi: {rate}. Stavka xarid kuni buyurtmada belgilanadi. Buyurtma puli xaridor butun buyurtmani olganda sizniki bo'ladi.", "Nuqta commission: {rate}. The rate is fixed in the order on the day of purchase. The money for an order becomes yours once the buyer has received the whole order."],
"свой магазин, без комиссии": ["o'z do'koni, komissiyasiz", "own shop, no commission"],
"К выплате сейчас": ["Hozir to'lanadi", "Due now"],
"Уже выплачено": ["Allaqachon to'langan", "Already paid out"],
"В пути (заказ ещё не доставлен)": ["Yo'lda (buyurtma hali yetkazilmagan)", "On the way (order not delivered yet)"],
"Продано / комиссия": ["Sotildi / komissiya", "Sold / commission"],
"Выплаты": ["To'lovlar", "Payouts"],
"Выплат пока не было": ["Hozircha to'lovlar bo'lmagan", "No payouts yet"],
"Скидки": ["Chegirmalar", "Discounts"],
"Скидки касаются только ваших вещей и идут из вашей части: выплата считается с цены после скидки. Если у вещи уже есть скидка сайта, покупатель получает большую из двух, они не складываются.": ["Chegirmalar faqat sizning mahsulotlaringizga tegishli va sizning ulushingizdan chiqadi: to'lov chegirmadan keyingi narxdan hisoblanadi. Agar mahsulotda sayt chegirmasi bo'lsa, xaridor ikkalasidan kattasini oladi, ular qo'shilmaydi.", "Discounts apply only to your items and come out of your share: the payout is counted from the price after the discount. If an item already has a site discount, the buyer gets the larger of the two; they don't add up."],
"Промокоды": ["Promokodlar", "Promo codes"],
"Промокодов пока нет": ["Hozircha promokodlar yo'q", "No promo codes yet"],
"Скидка на образ сохранена": ["Obraz chegirmasi saqlandi", "Look discount saved"],
"Скидка на образ выключена": ["Obraz chegirmasi o'chirildi", "Look discount switched off"],
"Скидка на образ": ["Obraz chegirmasi", "Look discount"],
"Когда покупатель берёт вашу вещь в образе из нескольких вещей.": ["Xaridor mahsulotingizni bir nechta mahsulotdan iborat obrazda olganda.", "When a buyer takes your item in a look of several items."],
"Нет": ["Yo'q", "None"],
"Вещей в образе от": ["Obrazdagi mahsulotlar soni, kamida", "Items in the look, from"],
"Сохраняем…": ["Saqlanmoqda…", "Saving…"],
"Такой промокод уже есть. Придумайте другой.": ["Bunday promokod allaqachon bor. Boshqasini o'ylab toping.", "This promo code already exists. Think of another one."],
"У магазина уже 200 промокодов.": ["Do'konda allaqachon 200 ta promokod bor.", "The shop already has 200 promo codes."],
"Промокод {code} создан": ["{code} promokodi yaratildi", "Promo code {code} created"],
"Новый промокод": ["Yangi promokod", "New promo code"],
"Латинские буквы и цифры, от 4 до 20. Действует только на ваши вещи.": ["Lotin harflari va raqamlar, 4 tadan 20 tagacha. Faqat sizning mahsulotlaringizga amal qiladi.", "Latin letters and digits, 4 to 20. Works only on your items."],
"Код": ["Kod", "Code"],
"Скидка, %": ["Chegirma, %", "Discount, %"],
"Действует до": ["Amal qilish muddati", "Valid until"],
"Сколько раз можно использовать (пусто — без ограничения)": ["Necha marta ishlatish mumkin (bo'sh — cheklovsiz)", "How many times it can be used (empty means no limit)"],
"Создаём…": ["Yaratilmoqda…", "Creating…"],
"Создать промокод": ["Promokod yaratish", "Create promo code"],
"До": ["Gacha", "Until"],
"Использован": ["Ishlatilgan", "Used up"],
"Статус": ["Holat", "Status"],
"Выключен": ["O'chirilgan", "Off"],
"Срок вышел": ["Muddati o'tgan", "Expired"],
"Работает": ["Ishlayapti", "Active"],
"Выключить": ["O'chirish", "Switch off"],
"Включить": ["Yoqish", "Switch on"],
"Магазин": ["Do'kon", "Shop"],
"Логотип": ["Logotip", "Logo"],
"Название *": ["Nomi *", "Name *"],
"Префикс артикула:": ["Artikul prefiksi:", "SKU prefix:"],
"Статус:": ["Holat:", "Status:"],
"активен": ["faol", "active"],
"приостановлен": ["to'xtatilgan", "paused"],
"Комиссия:": ["Komissiya:", "Commission:"],
"нет, свой магазин": ["yo'q, o'z do'koni", "none, own shop"],
"0% до {date}, потом {percent}%": ["{date} gacha 0%, keyin {percent}%", "0% until {date}, then {percent}%"],
"Статус и комиссию меняет администратор Nuqta.": ["Holat va komissiyani Nuqta administratori o'zgartiradi.", "The status and commission are changed by the Nuqta admin."],
"Группа заказов в Telegram": ["Telegramdagi buyurtmalar guruhi", "Telegram order group"],
"Подключена {date}. Каждый новый заказ приходит в группу с кнопками «Привёз на склад» и «Нет в наличии», а в 21:00 приходит отчёт за день.": ["{date} da ulangan. Har bir yangi buyurtma guruhga «Omborga olib keldim» va «Mavjud emas» tugmalari bilan keladi, soat 21:00 da esa kunlik hisobot keladi.", "Connected on {date}. Every new order arrives in the group with the buttons «Omborga olib keldim» (brought to the warehouse) and «Mavjud emas» (out of stock), and a daily report comes at 21:00."],
"Пока не подключена. Группу для вашего магазина создаёт и подключает администратор Nuqta.": ["Hozircha ulanmagan. Do'koningiz uchun guruhni Nuqta administratori yaratadi va ulaydi.", "Not connected yet. The Nuqta admin creates and connects the group for your shop."],
"Адрес точки сборки Nuqta появится здесь. Пока уточните его у менеджера.": ["Nuqta yig'ish punkti manzili shu yerda paydo bo'ladi. Hozircha uni menejerdan so'rang.", "The address of the Nuqta assembly point will appear here. For now, ask the manager."],
"Куда привезти вещи:": ["Mahsulotlarni qayerga olib kelish kerak:", "Where to bring the items:"],
"Открыть на карте": ["Xaritada ochish", "Open on the map"],
"Причина:": ["Sabab:", "Reason:"],
"по желанию": ["ixtiyoriy", "optional"],
"Телефон для связи": ["Aloqa uchun telefon", "Contact phone"],
"Группа Telegram для заказов": ["Buyurtmalar uchun Telegram guruhi", "Telegram group for orders"],
"Описание магазина (от 20 знаков)": ["Do'kon tavsifi (kamida 20 belgi)", "Shop description (20+ characters)"],
"Хотя бы один товар с фото и в наличии": ["Kamida bitta rasmli va mavjud tovar", "At least one item with a photo and in stock"],
"Магазин скрыт администратором. Покупатели его не видят.": ["Do'kon administrator tomonidan yashirilgan. Xaridorlar uni ko'rmaydi.", "The admin has hidden the shop. Buyers don't see it."],
"Исправьте это и напишите Nuqta, чтобы магазин снова открыли.": ["Buni tuzating va do'konni qayta ochish uchun Nuqtaga yozing.", "Fix this and write to Nuqta to have the shop opened again."],
"Всё готово. Nuqta проверит магазин и опубликует его, тогда его увидят покупатели.": ["Hammasi tayyor. Nuqta do'konni tekshirib e'lon qiladi, shunda uni xaridorlar ko'radi.", "All set. Nuqta will check the shop and publish it, then buyers will see it."],
"Заполните список ниже. Когда всё будет готово, Nuqta проверит магазин и опубликует его.": ["Quyidagi ro'yxatni to'ldiring. Hammasi tayyor bo'lgach, Nuqta do'konni tekshirib e'lon qiladi.", "Fill in the list below. When everything is ready, Nuqta will check the shop and publish it."],
"Готово {done} из {total}": ["{total} tadan {done} tasi tayyor", "{done} of {total} done"],
"Посмотреть, как увидят покупатели": ["Xaridorlar qanday ko'rishini ko'rish", "See it as buyers will"],
"Предпросмотр: магазин скрыт, покупатели его не видят.": ["Oldindan ko'rish: do'kon yashirilgan, xaridorlar uni ko'rmaydi.", "Preview: the shop is hidden, buyers don't see it."],
"Предпросмотр: покупатели увидят магазин таким после публикации.": ["Oldindan ko'rish: e'lon qilingach, xaridorlar do'konni shunday ko'radi.", "Preview: this is how buyers will see the shop once it is published."],
"Эту страницу сейчас видите только вы. Страницы товаров откроются после публикации.": ["Bu sahifani hozir faqat siz ko'ryapsiz. Tovar sahifalari e'lon qilingandan keyin ochiladi.", "Only you can see this page now. Item pages open once the shop is published."],
"Всё, что нужно. Оформите заказ — мы позвоним для подтверждения. Оплата при получении.": ["Kerakli hamma narsa. Buyurtma bering — tasdiqlash uchun qo'ng'iroq qilamiz. To'lov yetkazilganda.", "Everything you need. Place an order — we'll call to confirm. Pay on delivery."],
"Ташкент, Узбекистан": ["Toshkent, O'zbekiston", "Tashkent, Uzbekistan"],
"Ежедневно 9:00–21:00": ["Har kuni 9:00–21:00", "Daily 9:00–21:00"],
"Удалить запись?": ["Yozuvni o'chirasizmi?", "Delete this entry?"],
"Запись удалена": ["Yozuv o'chirildi", "Entry deleted"],
"Добавить запись": ["Yozuv qo'shish", "Add entry"],
"С даты": ["Sanadan", "From"],
"По дату": ["Sanagacha", "To"],
"Расходы по статьям": ["Xarajatlar moddalar bo'yicha", "Expenses by category"],
"Расходов за этот период нет": ["Bu davrda xarajat yo'q", "No expenses in this period"],
"Доход по источникам": ["Daromad manbalar bo'yicha", "Income by source"],
"Дохода за этот период нет": ["Bu davrda daromad yo'q", "No income in this period"],
"Из продаж на Nuqta покупатель уже получил {received}, в пути {open}.": ["Nuqta'dagi savdodan xaridor {received} miqdoridagisini oldi, yo'lda {open}.", "Of the sales on Nuqta, buyers have received {received}; {open} is on the way."],
"Записи": ["Yozuvlar", "Entries"],
"Тип записи": ["Yozuv turi", "Entry type"],
"Все записи": ["Barcha yozuvlar", "All entries"],
"Расходы": ["Xarajatlar", "Expenses"],
"Доходы": ["Daromadlar", "Income"],
"Продажи и комиссия Nuqta берутся из ваших заказов сами, без отменённых и тех, что были «Нет в наличии». Остальное впишите сами: закупку, доставку, налоги, рекламу. Nuqta не считает налог за вас: впишите сумму, которую платите.": ["Savdo va Nuqta komissiyasi buyurtmalaringizdan o'zi olinadi, bekor qilingan va «Mavjud emas» bo'lganlarsiz. Qolganini o'zingiz yozing: xarid, yetkazib berish, soliq, reklama. Nuqta soliqni siz uchun hisoblamaydi: to'laydigan summangizni yozing.", "Sales and the Nuqta commission come from your orders automatically, leaving out cancelled and out-of-stock ones. Enter the rest yourself: purchases, delivery, taxes, advertising. Nuqta does not calculate tax for you: enter the amount you pay."],
"Доход": ["Daromad", "Income"],
"в том числе вне Nuqta {sum}": ["shu jumladan Nuqta'dan tashqari {sum}", "including {sum} outside Nuqta"],
"в том числе комиссия Nuqta {sum}": ["shu jumladan Nuqta komissiyasi {sum}", "including the Nuqta commission of {sum}"],
"Прибыль": ["Foyda", "Profit"],
"{percent}% от дохода": ["daromadning {percent}%", "{percent}% of income"],
"Заказы на Nuqta": ["Nuqta'dagi buyurtmalar", "Orders on Nuqta"],
"средний чек {sum}, вещей {count}": ["o'rtacha chek {sum}, narsalar {count}", "average order {sum}, items {count}"],
"По месяцам": ["Oylar bo'yicha", "By month"],
"Доход и расходы по месяцам": ["Oylar bo'yicha daromad va xarajatlar", "Income and expenses by month"],
"Месяц": ["Oy", "Month"],
"Записей за этот период нет. Добавьте первую: например, закупку товара.": ["Bu davrda yozuv yo'q. Birinchisini qo'shing: masalan, tovar xaridini.", "No entries in this period. Add the first one, for example a purchase of goods."],
"Записей за этот период нет": ["Bu davrda yozuv yo'q", "No entries in this period"],
"Введите сумму больше нуля": ["Noldan katta summa kiriting", "Enter an amount above zero"],
"Запись сохранена": ["Yozuv saqlandi", "Entry saved"],
"Изменить запись": ["Yozuvni o'zgartirish", "Edit entry"],
"Новая запись": ["Yangi yozuv", "New entry"],
"Расход": ["Xarajat", "Expense"],
"Статья": ["Modda", "Category"],
"Сумма, сум": ["Summa, so'm", "Amount, UZS"],
"Дата": ["Sana", "Date"],
"Сохранение…": ["Saqlanmoqda…", "Saving…"],
"Прочитано": ["O'qildi", "Read"],
"Отправлено": ["Yuborildi", "Sent"],
"Напишите сообщение…": ["Xabar yozing…", "Write a message…"],
"Сообщение": ["Xabar", "Message"],
"Отправить": ["Yuborish", "Send"],
"Финансы": ["Moliya", "Finance"],
"Доходы, расходы и прибыль магазина. Продажи на Nuqta считаются сами, а закупку, доставку, налоги и рекламу вы вписываете.": ["Do'kon daromadi, xarajatlari va foydasi. Nuqta'dagi savdo o'zi hisoblanadi, xarid, yetkazib berish, soliq va reklamani esa siz yozasiz.", "Your shop's income, expenses and profit. Sales on Nuqta are counted automatically; you enter purchases, delivery, taxes and advertising."],
"Поддержка": ["Yordam", "Support"],
"Напишите администратору Nuqta: вопрос по магазину, заказу, выплате или публикации. Ответ придёт сюда.": ["Nuqta administratoriga yozing: do'kon, buyurtma, to'lov yoki e'lon qilish bo'yicha savol. Javob shu yerga keladi.", "Write to the Nuqta admin about your shop, an order, a payout or publishing. The answer comes here."],
"Сообщений пока нет. Задайте вопрос, и администратор ответит здесь.": ["Hozircha xabar yo'q. Savol bering, administrator shu yerda javob beradi.", "No messages yet. Ask a question and the admin will answer here."],
"Закупка товаров": ["Tovar xaridi", "Purchase of goods"],
"Логистика и доставка": ["Logistika va yetkazib berish", "Logistics and delivery"],
"Налоги": ["Soliqlar", "Taxes"],
"Маркетинг и реклама": ["Marketing va reklama", "Marketing and advertising"],
"Аренда": ["Ijara", "Rent"],
"Зарплаты": ["Ish haqi", "Salaries"],
"Упаковка": ["Qadoqlash", "Packaging"],
"Банк и платёжные сборы": ["Bank va to'lov yig'imlari", "Bank and payment fees"],
"Прочие расходы": ["Boshqa xarajatlar", "Other expenses"],
"Продажи вне Nuqta": ["Nuqta'dan tashqari savdo", "Sales outside Nuqta"],
"Прочий доход": ["Boshqa daromad", "Other income"],
"Этот месяц": ["Shu oy", "This month"],
"Прошлый месяц": ["O'tgan oy", "Last month"],
"3 месяца": ["3 oy", "3 months"],
"6 месяцев": ["6 oy", "6 months"],
"Этот год": ["Shu yil", "This year"],
"12 месяцев": ["12 oy", "12 months"],
"Продажи на Nuqta": ["Nuqta'dagi savdo", "Sales on Nuqta"],
"Комиссия Nuqta": ["Nuqta komissiyasi", "Nuqta commission"],
"Свой период": ["Boshqa davr", "Custom period"],
"Эта статья не подходит к типу записи.": ["Bu modda yozuv turiga mos emas.", "This category does not fit the entry type."],
"Проверьте дату.": ["Sanani tekshiring.", "Check the date."],
"Проверьте период.": ["Davrni tekshiring.", "Check the period."],
"Напишите сообщение.": ["Xabar yozing.", "Write a message."],
"Сообщение длиннее 2000 знаков.": ["Xabar 2000 belgidan uzun.", "The message is longer than 2000 characters."],
"Слишком много сообщений подряд. Подождите несколько минут.": ["Ketma-ket juda ko'p xabar. Bir necha daqiqa kuting.", "Too many messages in a row. Please wait a few minutes."],
};

export function tr(ru: string): string {
  const l = currentLocale();
  if (l === "ru") return ru;
  const e = DICT[ru];
  return e ? (l === "uz" ? e[0] : e[1]) : ru;
}

/**
 * A store setting typed in one language (the address, the working hours): shown in the visitor's
 * language when it matches a known phrase in any language, otherwise as typed.
 */
export function trSetting(value: string): string {
  const v = value.trim();
  if (DICT[v]) return tr(v);
  for (const [ru, e] of Object.entries(DICT)) if (e[0] === v || e[1] === v) return tr(ru);
  return value;
}

/** tr() with {name} placeholders filled in after translating. */
export function trf(ru: string, vars: Record<string, string | number>): string {
  let out = tr(ru);
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

/** "3 вещи" / "3 ta narsa" / "3 items". */
export function itemsWord(n: number): string {
  const l = currentLocale();
  if (l === "uz") return "ta narsa";
  if (l === "en") return n === 1 ? "item" : "items";
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "вещь";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "вещи";
  return "вещей";
}

/** "a, b и c" in the current language. */
export function joinList(words: string[]): string {
  if (words.length < 2) return words.join("");
  const and = { ru: "и", uz: "va", en: "and" }[currentLocale()] ?? "и";
  return `${words.slice(0, -1).join(", ")} ${and} ${words[words.length - 1]}`;
}
