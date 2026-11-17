import { z } from "zod";

/** Uzbek phone: +998 followed by 9 digits. Spaces, dashes and brackets are ignored. */
export const normalizePhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  if (d.length === 9) return `+998${d}`;
  return `+${d}`;
};
export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Укажите имя").max(80, "Слишком длинное имя"),
  phone: z.string().trim().transform(normalizePhone).refine((p) => /^\+998\d{9}$/.test(p), "Введите номер в формате +998 XX XXX XX XX"),
  address: z.string().trim().max(300).optional(),
  comment: z.string().trim().max(500).optional(),
});
export const ORDER_CONFIRMATION = "Спасибо за заказ! Ваша заявка принята. Мы скоро позвоним вам для подтверждения.";
