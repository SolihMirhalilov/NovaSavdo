import type { OrderStatus } from "./types";
export const ORDER_STATUS: Record<OrderStatus, string> = { new: "Новый", confirmed: "Подтверждён", shipped: "В доставке", delivered: "Доставлен", cancelled: "Отменён" };
