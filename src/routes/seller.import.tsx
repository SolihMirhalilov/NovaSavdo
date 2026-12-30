import { Link, createFileRoute } from "@tanstack/react-router";
import { Download, FileUp, Instagram } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Area, Btn, Card, PageHeader, Select } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { useCurrentSeller } from "@/lib/sellers";
import {
  IMPORT_TEMPLATE,
  instagramLinks,
  parseCsv,
  readXlsx,
  rowsFromTable,
  toolsError,
  type ImportRow,
} from "@/lib/sellerTools";

export const Route = createFileRoute("/seller/import")({ component: Page });

type Result = { created: number; errors: { row: number; error: string }[] };

const ERRORS: Record<string, string> = {
  no_name: "нет названия",
  no_price: "нет цены",
  invalid_number: "цена или остаток не число",
  invalid_sku: "артикул: только латинские буквы, цифры и дефис",
  sku_taken: "такой артикул уже есть",
  invalid_instagram: "ссылка не на пост Instagram",
  unknown_category: "нет такой категории",
  no_category: "нужна категория: укажите в строке или выберите выше",
};
const errText = (e: string) => ERRORS[e] ?? "строка не подошла";

function Page() {
  const { seller } = useCurrentSeller();
  const [cats, setCats] = useState<{ id: string; name_ru: string }[]>([]);
  const [category, setCategory] = useState("");
  const [publish, setPublish] = useState(false);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    void supabase
      .from("categories")
      .select("id,name_ru")
      .order("sort_order")
      .then((r) => setCats(r.data ?? []));
  }, []);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setResult(null);
    try {
      const table = /\.xlsx$/i.test(f.name)
        ? await readXlsx(new Uint8Array(await f.arrayBuffer()))
        : parseCsv(await f.text());
      const { rows: parsed, missing } = rowsFromTable(table);
      if (missing.length) {
        toast.error(`В файле нет колонок: ${missing.join(", ")}. Скачайте шаблон.`);
        return;
      }
      if (!parsed.length) {
        toast.error("В файле нет строк с товарами");
        return;
      }
      setFileName(f.name);
      setRows(parsed);
    } catch {
      toast.error("Не получилось прочитать файл. Сохраните его как .xlsx или .csv.");
    }
  };

  const send = async (list: ImportRow[]): Promise<boolean> => {
    setBusy(true);
    const r = await supabase.rpc("seller_import_products", {
      _seller: seller.id,
      _rows: list as never,
      _publish: publish,
      _category: category || null,
    });
    setBusy(false);
    if (r.error) {
      toast.error(toolsError(r.error.message));
      return false;
    }
    const res = r.data as unknown as Result;
    setResult(res);
    if (res.created) toast.success(`Добавлено товаров: ${res.created}`);
    if (res.errors.length) toast.error(`Не добавлено строк: ${res.errors.length}`);
    return res.errors.length === 0;
  };

  const fromLinks = instagramLinks(links);
  const igRows: ImportRow[] = fromLinks.map((u) => ({
    name: "",
    price: "",
    sizes: [],
    colors: [],
    images: [],
    instagram: u,
  }));

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([IMPORT_TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "nuqta-tovary.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl">
      <PageHeader title="Загрузка списком" />
      <Card className="mb-4 grid gap-3 sm:grid-cols-2">
        <Select
          label="Категория, если в строке не указана"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Не выбрана</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name_ru}
            </option>
          ))}
        </Select>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
          Сразу показать на сайте (товары с ценой)
        </label>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Без галочки товары появятся скрытыми в разделе{" "}
          <Link to="/seller/products" className="text-primary underline">
            Товары
          </Link>
          : проверьте фото и цену и включите их сами.
        </p>
      </Card>

      <Card className="mb-4 space-y-3">
        <div className="flex items-center gap-2 font-semibold">
          <FileUp className="h-4 w-4" />
          Файл Excel или CSV
        </div>
        <p className="text-sm text-muted-foreground">
          Одна строка — один товар. Нужны колонки «Название» и «Цена». Размеры и цвета через
          запятую, фото — ссылками через пробел. До 300 строк за раз.
        </p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm hover:bg-muted">
            <FileUp className="h-4 w-4" />
            {fileName || "Выбрать файл"}
            <input
              type="file"
              accept=".xlsx,.csv,text/csv"
              hidden
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <Btn variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4" />
            Шаблон
          </Btn>
        </div>
        {rows && (
          <>
            <div className="max-h-80 overflow-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">#</th>
                    <th className="px-2 py-1.5">Название</th>
                    <th className="px-2 py-1.5">Цена</th>
                    <th className="px-2 py-1.5">Размеры</th>
                    <th className="px-2 py-1.5">Цвета</th>
                    <th className="px-2 py-1.5">Остаток</th>
                    <th className="px-2 py-1.5">Фото</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const bad = result?.errors.find((e) => e.row === i + 1);
                    return (
                      <tr key={i} className={bad ? "bg-destructive/10" : "border-t"}>
                        <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                        <td className="px-2 py-1.5">
                          {r.name || "—"}
                          {bad && (
                            <div className="text-xs text-destructive">{errText(bad.error)}</div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5">
                          {Number(r.price) ? formatUZS(Number(r.price)) : r.price || "—"}
                        </td>
                        <td className="px-2 py-1.5">{r.sizes.join(", ")}</td>
                        <td className="px-2 py-1.5">{r.colors.join(", ")}</td>
                        <td className="px-2 py-1.5">{r.stock || "0"}</td>
                        <td className="px-2 py-1.5">{r.images.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Btn
                variant="ghost"
                onClick={() => {
                  setRows(null);
                  setFileName("");
                  setResult(null);
                }}
              >
                Очистить
              </Btn>
              <Btn disabled={busy || rows.length > 300} onClick={() => void send(rows)}>
                Добавить {rows.length} товаров
              </Btn>
            </div>
          </>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2 font-semibold">
          <Instagram className="h-4 w-4" />
          Ссылки на посты Instagram
        </div>
        <p className="text-sm text-muted-foreground">
          Вставьте ссылки на посты, по одной в строке. Для каждой появится скрытый черновик со
          ссылкой на пост: допишите название и цену, добавьте фото и включите товар.
        </p>
        <Area
          label="Ссылки"
          rows={5}
          value={links}
          onChange={(e) => setLinks(e.target.value)}
          placeholder="https://www.instagram.com/p/…"
        />
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            Найдено ссылок: {fromLinks.length}
            {fromLinks.length > 0 && !category && ". Выберите категорию выше."}
          </span>
          <Btn
            disabled={busy || !fromLinks.length || fromLinks.length > 300 || !category}
            onClick={() => void send(igRows).then((ok) => ok && setLinks(""))}
          >
            Создать черновики
          </Btn>
        </div>
      </Card>

      {result && (
        <Card className="mt-4 text-sm">
          Добавлено: {result.created}.{" "}
          {result.errors.length
            ? `Не добавлено строк: ${result.errors.length} (подсвечены красным).`
            : "Ошибок нет."}
          {result.created > 0 && (
            <>
              {" "}
              <Link to="/seller/products" className="text-primary underline">
                Открыть товары
              </Link>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
