import { createFileRoute } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Btn, Card, Field, PageHeader, errMsg } from "@/components/admin/ui";
import { uploadImage } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import { TelegramGroupStatus } from "@/components/seller/TelegramGroup";
import { sellerError, useCurrentSeller } from "@/lib/sellers";

export const Route = createFileRoute("/seller/profile")({ component: Page });

function Page() {
  const { seller, reload } = useCurrentSeller();
  const [logo, setLogo] = useState(seller.logo ?? "");
  const [busy, setBusy] = useState(false);
  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      setLogo(await uploadImage(file, `seller/${seller.id}/logo`));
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
    const r = await supabase.rpc("seller_update_profile", {
      _seller: seller.id,
      _name: g("name"),
      _logo: logo || null,
      _phone: g("phone") || null,
      _telegram: g("telegram") || null,
    });
    setBusy(false);
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success("Сохранено");
    reload();
  };
  const free =
    seller.commission_free_until &&
    seller.commission_free_until >= new Date().toISOString().slice(0, 10);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Магазин" />
      <form onSubmit={submit} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
        <div className="flex items-center gap-3 sm:col-span-2">
          {logo ? (
            <img src={logo} alt="" className="h-16 w-16 rounded-xl object-cover" />
          ) : (
            <div className="h-16 w-16 rounded-xl bg-muted" />
          )}
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm hover:bg-muted">
            <Upload className="h-4 w-4" />
            {busy ? "Загрузка…" : "Логотип"}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void onLogo(e.target.files?.[0])}
            />
          </label>
        </div>
        <Field
          label="Название *"
          name="name"
          required
          minLength={2}
          maxLength={60}
          defaultValue={seller.name}
        />
        <Field label="Телефон" name="phone" maxLength={30} defaultValue={seller.phone ?? ""} />
        <Field
          label="Telegram"
          name="telegram"
          maxLength={60}
          defaultValue={seller.telegram ?? ""}
          placeholder="@shop"
        />
        <div className="flex items-end justify-end sm:col-span-2">
          <Btn type="submit" disabled={busy}>
            Сохранить
          </Btn>
        </div>
      </form>
      <Card className="mt-4 space-y-1 text-sm">
        <div>
          <span className="text-muted-foreground">Префикс артикула:</span> {seller.sku_prefix}
        </div>
        <div>
          <span className="text-muted-foreground">Статус:</span>{" "}
          {seller.status === "active" ? "активен" : "приостановлен"}
        </div>
        <div>
          <span className="text-muted-foreground">Комиссия:</span>{" "}
          {seller.is_own
            ? "нет, свой магазин"
            : free
              ? `0% до ${seller.commission_free_until}, потом ${Number(seller.commission_percent)}%`
              : `${Number(seller.commission_percent)}%`}
        </div>
        <p className="pt-1 text-xs text-muted-foreground">
          Статус и комиссию меняет администратор Nuqta.
        </p>
      </Card>
      <TelegramGroupStatus sellerId={seller.id} />
    </div>
  );
}
