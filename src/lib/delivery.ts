/**
 * Delivery rule decided on 28 Dec 2026: one delivery per order, whatever number of shops is in it.
 * The buyer pays 25 000 sum; from 700 000 sum of goods (after discounts) delivery is free.
 * Keep in step with orders_set_delivery_fee in db/delivery-fee.sql: the server's fee is the one kept.
 */
export const DELIVERY_FEE = 25_000;
export const FREE_DELIVERY_FROM = 700_000;

/** How long an order takes, shown big on the product page and in the cart. */
export const DELIVERY_DAYS = { min: 7, max: 10 } as const;

/** Delivery fee for an order whose goods come to `goodsTotal` sum. Empty order: no fee. */
export function deliveryFee(goodsTotal: number): number {
  if (!(goodsTotal > 0)) return 0;
  return goodsTotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
}

/** How much more the buyer needs to add for free delivery; 0 when it is already free (or the cart is empty). */
export function missingForFreeDelivery(goodsTotal: number): number {
  if (!(goodsTotal > 0) || goodsTotal >= FREE_DELIVERY_FROM) return 0;
  return FREE_DELIVERY_FROM - goodsTotal;
}

/** What the buyer pays: goods plus delivery. */
export function amountDue(goodsTotal: number, fee = deliveryFee(goodsTotal)): number {
  return goodsTotal + fee;
}
