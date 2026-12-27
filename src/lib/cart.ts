import type { CartItem, Product } from "./types";

export interface CartLine extends CartItem { product: Product; lineTotal: number }

export function cartLines(cart: CartItem[], products: Product[]): CartLine[] {
  return cart.flatMap((i) => {
    const product = products.find((p) => p.id === i.productId);
    return product ? [{ ...i, product, lineTotal: (i.unitPrice ?? product.price) * i.quantity }] : [];
  });
}
export function cartTotals(lines: CartLine[]) {
  const subtotal = lines.reduce((s, l) => s + (l.originalUnitPrice ?? l.product.oldPrice ?? l.product.price) * l.quantity, 0);
  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  return { subtotal, total, discount: subtotal - total, count };
}
export const sameLine = (a: CartItem, b: CartItem) =>
  a.productId === b.productId && a.size === b.size && a.color === b.color && a.outfitGroupId === b.outfitGroupId;

export function addToCart(cart: CartItem[], item: CartItem, maxStock: number): CartItem[] {
  const existing = cart.find((c) => sameLine(c, item));
  if (existing) {
    return cart.map((c) => (sameLine(c, item) ? { ...c, quantity: Math.min(maxStock, c.quantity + item.quantity) } : c));
  }
  return [...cart, { ...item, quantity: Math.min(maxStock, item.quantity) }];
}
/** Gives one cart line another size; if a line with that size is already there, the two join. */
export function changeSize(cart: CartItem[], item: CartItem, size: string | undefined, maxStock: number): CartItem[] {
  const index = cart.findIndex((c) => sameLine(c, item));
  if (index < 0) return cart;
  const line = cart[index]!;
  const moved = { ...line, size };
  const target = cart.findIndex((c, i) => i !== index && sameLine(c, moved));
  if (target < 0) return cart.map((c, i) => (i === index ? moved : c));
  return cart.flatMap((c, i) => (i === index ? [] : i === target ? [{ ...c, quantity: Math.min(maxStock, c.quantity + line.quantity) }] : [c]));
}
export function setQuantity(cart: CartItem[], item: CartItem, quantity: number, maxStock: number): CartItem[] {
  if (quantity <= 0) return cart.filter((c) => !sameLine(c, item));
  return cart.map((c) => (sameLine(c, item) ? { ...c, quantity: Math.min(maxStock, quantity) } : c));
}
