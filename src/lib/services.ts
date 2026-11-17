import { addToCart, setQuantity } from "./cart";
import { uid } from "./format";
import { getState, setState } from "./store";
import type { CartItem, Category, HomeWidget, Order, Product, Promotion, StoreSettings, CustomerProfile, Locale } from "./types";

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const cartService = {
  add(item: CartItem) {
    const p = getState().products.find((x) => x.id === item.productId);
    if (!p || p.stock <= 0) return;
    setState((s) => ({ cart: addToCart(s.cart, item, p.stock) }));
  },
  setQty(item: CartItem, q: number) {
    const p = getState().products.find((x) => x.id === item.productId);
    setState((s) => ({ cart: setQuantity(s.cart, item, q, p?.stock ?? 0) }));
  },
  clear() { setState(() => ({ cart: [] })); },
};

export const favoritesService = {
  toggle(id: string) {
    setState((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] }));
  },
};

export const searchService = {
  remember(q: string) {
    const t = q.trim();
    if (!t) return;
    setState((s) => ({ searchHistory: [t, ...s.searchHistory.filter((x) => x !== t)].slice(0, 8) }));
  },
  clearHistory() { setState(() => ({ searchHistory: [] })); },
};

export const orderService = {
  create(input: { customerName: string; phone: string; address?: string; comment?: string }): Order {
    const s = getState();
    const items = s.cart.flatMap((c) => {
      const p = s.products.find((x) => x.id === c.productId);
      return p ? [{ productId: p.id, name: p.name, price: p.price, quantity: c.quantity, size: c.size, color: c.color }] : [];
    });
    const order: Order = {
      id: uid(), number: 1000 + s.orders.length + 1, ...input, items,
      total: items.reduce((a, i) => a + i.price * i.quantity, 0), status: "new", createdAt: new Date().toISOString(),
    };
    setState((st) => ({
      orders: [order, ...st.orders], cart: [],
      profile: { name: input.customerName, phone: input.phone, address: input.address ?? st.profile.address },
      products: st.products.map((p) => { const it = items.find((i) => i.productId === p.id); return it ? { ...p, stock: Math.max(0, p.stock - it.quantity) } : p; }),
    }));
    return order;
  },
  setStatus(id: string, status: Order["status"]) { setState((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) })); },
};

export const adminService = {
  saveProduct(p: Product) { setState((s) => ({ products: upsert(s.products, p) })); },
  deleteProduct(id: string) { setState((s) => ({ products: s.products.filter((p) => p.id !== id) })); },
  saveCategory(c: Category) { setState((s) => ({ categories: upsert(s.categories, c) })); },
  deleteCategory(id: string) { setState((s) => ({ categories: s.categories.filter((c) => c.id !== id && c.parentId !== id) })); },
  saveWidget(w: HomeWidget) { setState((s) => ({ widgets: upsert(s.widgets, w) })); },
  deleteWidget(id: string) { setState((s) => ({ widgets: s.widgets.filter((w) => w.id !== id) })); },
  moveWidget(id: string, dir: -1 | 1) {
    setState((s) => {
      const list = [...s.widgets].sort((a, b) => a.sortOrder - b.sortOrder);
      const i = list.findIndex((w) => w.id === id); const j = i + dir;
      if (j < 0 || j >= list.length) return {};
      const tmp = list[i]!; list[i] = list[j]!; list[j] = tmp;
      return { widgets: list.map((w, k) => ({ ...w, sortOrder: k + 1 })) };
    });
  },
  savePromotion(p: Promotion) { setState((s) => ({ promotions: upsert(s.promotions, p) })); },
  deletePromotion(id: string) { setState((s) => ({ promotions: s.promotions.filter((p) => p.id !== id) })); },
  saveSettings(settings: StoreSettings) { setState(() => ({ settings })); },
  setStock(id: string, stock: number) { setState((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, stock } : p)) })); },
  importProducts(list: Product[]) { setState((s) => ({ products: list.reduce(upsert, s.products) })); },
};

export const profileService = {
  save(profile: CustomerProfile) { setState(() => ({ profile })); },
  setLocale(locale: Locale) { setState(() => ({ locale })); },
};
