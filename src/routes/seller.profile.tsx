import { createFileRoute } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Area, Btn, Card, Field, PageHeader, errMsg } from "@/components/admin/ui";
import { uploadImage } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import { TelegramGroupStatus } from "@/components/seller/TelegramGroup";
import { sellerError, useCurrentSeller } from "@/lib/sellers";
import { applicationError } from "@/lib/sellerSignup";
import { shopUrl } from "@/lib/shopPage";
import { tr, trf } from "@/lib/tr";

export const Route = createFileRoute("/seller/profile")({ component: Page });

function Page() {
  const { seller, reload } = useCurrentSeller();
  const [logo, setLogo] = useState(seller.logo ?? "");
  const [cover, setCover] = useState(seller.cover ?? "");
  const [busy, setBusy] = useState(false);
  const upload = async (file: File | undefined, kind: "logo" | "cover") => {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadImage(file, `seller/${seller.id}/${kind}`);
      if (kind === "logo") setLogo(url);
      else setCover(url);
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    setBusy(true);
    const r = await supabase.rpc("seller_update_shop", {
      _seller: seller.id,
      _name: g("name"),
      _logo: logo || null,
      _cover: cover || null,
      _phone: g("phone") || null,
      _telegram: g("telegram") || null,
      _instagram: g("instagram") || null,
      _tg_channel: g("tg_channel") || null,
      _description: g("description") || null,
    });
    setBusy(false);
    if (r.error) {
      const m = r.error.message;
      toast.error(tr(m.includes("invalid_") ? applicationError(m) : sellerError(m)));
      return;
    }
    toast.success(tr("Сохранено"));
    reload();
  };
  const free =
    seller.commission_free_until &&
    seller.commission_free_until >= new Date().toISOString().slice(0, 10);
  return (
    <div className="max-w-2xl">
      <PageHeader title={tr("Магазин")} />
      <form onSubmit={submit} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <div
            className="relative h-28 overflow-hidden rounded-xl bg-muted bg-cover bg-center"
            style={cover ? { backgroundImage: `url(${cover})` } : undefined}
          >
            <label className="absolute bottom-2 right-2 flex cursor-pointer items-center gap-2 rounded-lg border bg-background/90 px-3 py-1.5 text-xs font-semibold hover:bg-background">
              <Upload className="h-3.5 w-3.5" />
              {tr("Обложка")}
              <input type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0], "cover")} />
            </label>
          </div>
          <div className="flex items-center gap-3">
            {logo ? (
              <img src={logo} alt="" className="h-16 w-16 rounded-xl object-cover" />
            ) : (
              <div className="h-16 w-16 rounded-xl bg-muted" />
            )}
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm hover:bg-muted">
              <Upload className="h-4 w-4" />
              {busy ? tr("Загрузка…") : tr("Логотип")}
              <input type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0], "logo")} />
            </label>
          </div>
        </div>
        <Field
          label={tr("Название *")}
          name="name"
          required
          minLength={2}
          maxLength={60}
          defaultValue={seller.name}
        />
        <Field
          label={tr("Телефон")}
          name="phone"
          maxLength={30}
          defaultValue={seller.phone ?? ""}
        />
        <Field
          label={tr("Telegram для связи")}
          name="telegram"
          maxLength={60}
          defaultValue={seller.telegram ?? ""}
          placeholder="@shop"
        />
        <Field
          label="Instagram"
          name="instagram"
          maxLength={60}
          defaultValue={seller.instagram ?? ""}
          placeholder="@shop"
        />
        <Field
          label={tr("Telegram-канал")}
          name="tg_channel"
          maxLength={60}
          defaultValue={seller.tg_channel ?? ""}
          placeholder="@channel"
        />
        <div className="sm:col-span-2">
          <Area
            label={tr("Описание магазина")}
            name="description"
            maxLength={1000}
            rows={4}
            defaultValue={seller.description ?? ""}
            placeholder={tr("Что продаёте, для кого, откуда товар, как быстро отправляете")}
          />
        </div>
        <div className="flex items-end justify-between gap-2 sm:col-span-2">
          {seller.status === "active" ? (
            <a href={shopUrl(seller.slug)} target="_blank" rel="noopener noreferrer" className="text-sm text-primary">
              {tr("Страница магазина →")}
            </a>
          ) : (
            <span className="text-sm text-muted-foreground">
              {tr("Страница магазина появится после публикации")}
            </span>
          )}
          <Btn type="submit" disabled={busy}>
            {tr("Сохранить")}
          </Btn>
        </div>
      </form>
      <Card className="mt-4 space-y-1 text-sm">
        <div>
          <span className="text-muted-foreground">{tr("Префикс артикула:")}</span>{" "}
          {seller.sku_prefix}
        </div>
        <div>
          <span className="text-muted-foreground">{tr("Статус:")}</span>{" "}
          {seller.status === "active"
            ? tr("активен")
            : seller.status === "draft"
              ? tr("ждёт публикации")
              : tr("приостановлен")}
        </div>
        <div>
          <span className="text-muted-foreground">{tr("Комиссия:")}</span>{" "}
          {seller.is_own
            ? tr("нет, свой магазин")
            : free
              ? trf("0% до {date}, потом {percent}%", {
                  date: seller.commission_free_until ?? "",
                  percent: Number(seller.commission_percent),
                })
              : `${Number(seller.commission_percent)}%`}
        </div>
        <p className="pt-1 text-xs text-muted-foreground">
          {tr("Статус и комиссию меняет администратор Nuqta.")}
        </p>
      </Card>
      <TelegramGroupStatus sellerId={seller.id} />
    </div>
  );
}
