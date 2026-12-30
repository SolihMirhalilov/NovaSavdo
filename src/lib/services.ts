import { deliveryFee } from "./delivery";
import { addToCart, cartLines, changeSize, setQuantity } from "./cart";
import { applyQuantityDiscount } from "./quantityDiscount";
import type { MySizes, SizeKind } from "./sizes";
import { uid } from "./format";
import { getState, refreshCatalog, setState } from "./store";
import { cancelMyOrder, fetchMyOrderItemStages, fetchMyOrderStatuses, logSearch, placeOrder } from "./db";
import { mergeItemStages } from "./orderStages";
import { mergeOrderStatuses } from "./orderStatus";
import type { CartItem, Category, HomeWidget, Order, Product, Promotion, StoreSettings, CustomerProfile, Locale } from "./types";

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const cartService = {
  add(item: CartItem) {
    const p = getState().products.find((x) => x.id === item.productId);
    if (!p || p.stock <= 0) return;
    setState((s) => ({ cart: addToCart(s.cart, item, p.stock) }));
  },
  addOutfit(items: CartItem[]) {
    setState((s) => ({
      cart: items.reduce((cart, item) => {
        const p = s.products.find((x) => x.id === item.productId);
        return p && p.stock > 0 ? addToCart(cart, item, p.stock) : cart;
      }, s.cart),
    }));
  },
  setQty(item: CartItem, q: number) {
    const p = getState().products.find((x) => x.id === item.productId);
    setState((s) => ({ cart: setQuantity(s.cart, item, q, p?.stock ?? 0) }));
  },
  setSize(item: CartItem, size: string | undefined) {
    const p = getState().products.find((x) => x.id === item.productId);
    setState((s) => ({ cart: changeSize(s.cart, item, size, p?.stock ?? 0) }));
  },
  clear() { setState(() => ({ cart: [] })); },
};

export const sizeService = {
  setMine(kind: SizeKind, size: string | undefined) {
    setState((s) => {
      const next: MySizes = { ...s.mySizes };
      if (size) next[kind] = size;
      else delete next[kind];
      return { mySizes: next };
    });
  },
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
    logSearch(t);
    setState((s) => ({ searchHistory: [t, ...s.searchHistory.filter((x) => x !== t)].slice(0, 8) }));
  },
  clearHistory() { setState(() => ({ searchHistory: [] })); },
};

export const orderService = {
  async create(input: { customerName: string; phone: string; address?: string; comment?: string }, promo?: string): Promise<Order> {
    const s = getState();
    // Same prices the cart showed, quantity discount included; the server's total is the one kept.
    const { lines } = applyQuantityDiscount(cartLines(s.cart, s.products), s.quantityTiers ?? []);
    const items = lines.map((l) => ({
      productId: l.product.id, name: l.product.name, price: l.unitPrice ?? l.product.price, originalPrice: l.originalUnitPrice ?? l.product.price,
      quantity: l.quantity, size: l.size, color: l.color, outfitGroupId: l.outfitGroupId,
      outfitRuleId: l.outfitRuleId, outfitDiscountPercent: l.outfitDiscountPercent, quantityDiscountPercent: l.quantityDiscountPercent,
    }));
    const res = await placeOrder({ ...input, promo, items });
    const order: Order = { id: res.id, number: res.number, ...input, items, total: Number(res.total), deliveryFee: deliveryFee(Number(res.total)), status: "new", createdAt: new Date().toISOString() };
    setState((st) => ({
      orders: [order, ...st.orders], cart: [],
      profile: { name: input.customerName, phone: input.phone, address: input.address ?? st.profile.address },
    }));
    void refreshCatalog();
    return order;
  },
  /** Cancels one of this device's (or the signed-in account's) orders on the server, then marks it cancelled here. */
  async cancel(orderId: string, accountOrder?: Order) {
    // An order placed while signed in on another device is not saved here; the account page passes it in.
    const order = getState().orders.find((o) => o.id === orderId) ?? accountOrder;
    if (!order) throw new Error("order_not_found");
    await cancelMyOrder(order.id, order.phone);
    setState((st) => ({ orders: st.orders.map((o) => (o.id === orderId ? { ...o, status: "cancelled", cancelledBy: "customer" } : o)) }));
    void refreshCatalog();
  },
  /** Brings this device's saved orders up to date with the shop's statuses. Quietly does nothing on failure. */
  async refreshStatuses() {
    const byPhone = new Map<string, string[]>();
    for (const o of getState().orders) byPhone.set(o.phone, [...(byPhone.get(o.phone) ?? []), o.id]);
    for (const [phone, ids] of byPhone) {
      try {
        const fresh = await fetchMyOrderStatuses(ids, phone);
        const current = getState().orders;
        const orders = mergeOrderStatuses(current, fresh);
        if (orders !== current) setState(() => ({ orders }));
        const stages = await fetchMyOrderItemStages(ids, phone);
        const now = getState().orders;
        const withStages = mergeItemStages(now, stages);
        if (withStages !== now) setState(() => ({ orders: withStages }));
      } catch {
        /* status refresh is optional */
      }
    }
  },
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
  setLocale(locale: Locale) { setState(() => ({ locale })); void refreshCatalog(); },
};
