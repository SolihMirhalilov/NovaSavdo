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
]
};

export function tr(ru: string): string {
  const l = currentLocale();
  if (l === "ru") return ru;
  const e = DICT[ru];
  return e ? (l === "uz" ? e[0] : e[1]) : ru;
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
