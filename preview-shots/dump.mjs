// Saves the live catalogue (public data, same query as the site) so the look rules can be checked offline.
import { writeFileSync } from "node:fs";
const base = "https://zwwoyvmlyburlpgnicvx.supabase.co/rest/v1/";
const key = "sb_publishable_3clRZ8LwmIa4Jl4LpGEs8w_C-UsS4Lt";
const get = async (path) => {
  const res = await fetch(base + path, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(path + " " + res.status + " " + (await res.text()));
  return res.json();
};
const categories = await get("categories?select=*&order=sort_order");
const products = await get(
  "products?select=*,brands(name),product_images(url,sort_order),product_outfit_images(color,image_url),inventory(quantity)&is_active=eq.true",
);
writeFileSync("preview-shots/catalog.json", JSON.stringify({ at: new Date().toISOString(), categories, products }));
console.log("categories", categories.length, "products", products.length);
