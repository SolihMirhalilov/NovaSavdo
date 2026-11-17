import type { Locale } from "./types";
import { useStore } from "./store";

const dict = {
  ru: { catalog: "Каталог", search: "Искать товары, бренды и артикулы", favorites: "Избранное", cart: "Корзина", account: "Войти", addToCart: "В корзину", inStock: "В наличии", outOfStock: "Нет в наличии", checkout: "Оформить заказ", total: "Итого", all: "Смотреть все", similar: "Похожие товары", empty: "Здесь пока пусто" },
  uz: { catalog: "Katalog", search: "Mahsulotlar, brendlar va artikullarni qidirish", favorites: "Saralangan", cart: "Savat", account: "Kirish", addToCart: "Savatga", inStock: "Mavjud", outOfStock: "Mavjud emas", checkout: "Buyurtma berish", total: "Jami", all: "Barchasi", similar: "O'xshash mahsulotlar", empty: "Hozircha bo'sh" },
  en: { catalog: "Catalog", search: "Search products, brands and SKUs", favorites: "Favorites", cart: "Cart", account: "Sign in", addToCart: "Add to cart", inStock: "In stock", outOfStock: "Out of stock", checkout: "Checkout", total: "Total", all: "View all", similar: "Similar products", empty: "Nothing here yet" },
} satisfies Record<Locale, Record<string, string>>;

export type TKey = keyof typeof dict.ru;
export function useT() {
  const locale = useStore((s) => s.locale);
  return (k: TKey) => dict[locale][k] ?? dict.ru[k];
}
