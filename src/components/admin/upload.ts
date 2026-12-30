import { supabase } from "@/integrations/supabase/client";

/** Uploads an image to the private media bucket and returns a long-lived signed URL. */
export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Faqat rasm fayllari");
  if (file.size > 10 * 1024 * 1024) throw new Error("Rasm 10 MB dan oshmasin");
  const ext =
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error(up.error.message);
  const s = await supabase.storage.from("media").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (s.error || !s.data) throw new Error(s.error?.message ?? "URL xatosi");
  return s.data.signedUrl;
}

/** Uploads the separate transparent PNG used only by the Outfit Builder. */
export async function uploadOutfitImage(file: File, folder = "outfits"): Promise<string> {
  if (file.type !== "image/png") throw new Error("Outfit Builder PNG faqat PNG formatida bo'lsin");
  return uploadImage(file, folder);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9а-яё\s-]/gi, "")
    .replace(/[а-яё]/gi, (c) => {
      const m: Record<string, string> = {
        а: "a",
        б: "b",
        в: "v",
        г: "g",
        д: "d",
        е: "e",
        ё: "e",
        ж: "zh",
        з: "z",
        и: "i",
        й: "y",
        к: "k",
        л: "l",
        м: "m",
        н: "n",
        о: "o",
        п: "p",
        р: "r",
        с: "s",
        т: "t",
        у: "u",
        ф: "f",
        х: "h",
        ц: "c",
        ч: "ch",
        ш: "sh",
        щ: "sch",
        ы: "y",
        э: "e",
        ю: "yu",
        я: "ya",
      };
      return m[c.toLowerCase()] ?? "";
    })
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80) || crypto.randomUUID().slice(0, 8);
