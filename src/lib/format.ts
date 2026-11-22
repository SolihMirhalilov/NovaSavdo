import { getState } from "./store";

const CURRENCY = { uz: "so'm", ru: "сум", en: "UZS" } as const;
export function formatUZS(n: number): string {
  return new Intl.NumberFormat("ru-RU").format(Math.round(n)).replace(/\u00a0/g, " ") + " " + CURRENCY[getState().locale];
}
export function discountPercent(price: number, oldPrice?: number): number {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round((1 - price / oldPrice) * 100);
}
export function slugify(s: string): string {
  const map: Record<string, string> = {а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"c",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya"};
  return s.toLowerCase().split("").map((c) => map[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
export const uid = () => Math.random().toString(36).slice(2, 10);
