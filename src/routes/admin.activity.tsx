import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Btn, Empty, ErrorBox, Field, Loading, PageHeader, Select, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { ACTION_LABEL, ENTITY_LABEL, KIND_LABEL, changeLines } from "@/lib/activity";
import { meta } from "@/lib/meta";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/activity")({
  head: () => meta("Kim nima qildi", "Sotuvchilar va adminlar o'zgarishlari jurnali"),
  component: Page,
});

type Row = Database["public"]["Tables"]["activity_log"]["Row"];
type Seller = { id: string; name: string };

const PAGE = 200;
const KIND_CLASS: Record<string, string> = {
  admin: "bg-primary/10 text-primary",
  seller: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  bot: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  system: "bg-muted text-muted-foreground",
};

function Page() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [seller, setSeller] = useState("");
  const [entity, setEntity] = useState("");
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    void supabase
      .from("sellers")
      .select("id, name")
      .order("name")
      .then((r) => setSellers((r.data as Seller[]) ?? []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    let q = supabase.from("activity_log").select("*").order("at", { ascending: false }).limit(limit);
    if (seller) q = q.eq("seller_id", seller);
    if (entity) q = q.eq("entity", entity);
    if (kind) q = q.eq("actor_kind", kind);
    void q.then((r) => {
      if (cancelled) return;
      if (r.error) setErr(r.error);
      else {
        setErr(null);
        setRows(r.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [seller, entity, kind, limit]);

  const sellerName = useMemo(() => new Map(sellers.map((s) => [s.id, s.name])), [sellers]);
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!rows || !needle) return rows;
    return rows.filter((r) =>
      [r.title, r.actor_email, r.seller_id ? sellerName.get(r.seller_id) : ""].some((v) => v?.toLowerCase().includes(needle)),
    );
  }, [rows, search, sellerName]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Kim nima qildi"
        actions={
          <>
            <Field label="Qidirish: nom yoki email" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={seller} onChange={(e) => setSeller(e.target.value)}>
              <option value="">Barcha do'konlar</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select value={entity} onChange={(e) => setEntity(e.target.value)}>
              <option value="">Hamma narsa</option>
              {Object.entries(ENTITY_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Kim bo'lsa ham</option>
              {Object.entries(KIND_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          </>
        }
      />
      {err ? (
        <ErrorBox error={err} />
      ) : !shown ? (
        <Loading />
      ) : !shown.length ? (
        <Empty text="Hozircha hech narsa yo'q. Sotuvchi yoki admin mahsulot, qoldiq, narx yoki buyurtmani o'zgartirsa, shu yerda ko'rinadi." />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Vaqt</Th>
                <Th>Kim</Th>
                <Th>Do'kon</Th>
                <Th>Nima</Th>
                <Th>O'zgarish</Th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const lines = changeLines(r.action, r.changes);
                return (
                  <tr key={r.id} className="border-t align-top">
                    <Td className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(r.at).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}
                    </Td>
                    <Td>
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", KIND_CLASS[r.actor_kind] ?? KIND_CLASS.system)}>
                        {KIND_LABEL[r.actor_kind] ?? r.actor_kind}
                      </span>
                      {r.actor_email && <div className="mt-1 text-xs">{r.actor_email}</div>}
                    </Td>
                    <Td className="text-sm">{r.seller_id ? (sellerName.get(r.seller_id) ?? "—") : "—"}</Td>
                    <Td className="text-sm">
                      <div className="font-semibold">
                        {ENTITY_LABEL[r.entity] ?? r.entity} {ACTION_LABEL[r.action] ?? r.action}
                      </div>
                      {r.title && <div className="text-muted-foreground">{r.title}</div>}
                    </Td>
                    <Td className="text-xs">
                      {lines.length ? (
                        <ul className="space-y-0.5">
                          {lines.map((l) => (
                            <li key={l}>{l}</li>
                          ))}
                        </ul>
                      ) : (
                        "—"
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {rows && rows.length >= limit && (
            <Btn variant="outline" onClick={() => setLimit(limit + PAGE)}>
              Yana ko'rsatish
            </Btn>
          )}
        </>
      )}
    </div>
  );
}
