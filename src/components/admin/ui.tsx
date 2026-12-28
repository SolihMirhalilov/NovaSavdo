import type React from "react";
import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">{title}</h1><div className="flex flex-wrap gap-2">{actions}</div></div>;
}
export const Card = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("rounded-2xl border bg-card p-4", className)}>{children}</div>;
export function Btn({ variant = "primary", className, ...p }: { variant?: "primary" | "outline" | "danger" | "ghost" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const v = { primary: "bg-primary text-primary-foreground hover:bg-primary/90", outline: "border bg-background hover:bg-muted", danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90", ghost: "hover:bg-muted" }[variant];
  return <button {...p} className={cn("inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition disabled:opacity-50", v, className)} />;
}
const inputCls = "w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
export function Field({ label, ...p }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block space-y-1"><span className="text-xs font-semibold text-muted-foreground">{label}</span><input {...p} className={inputCls} /></label>;
}
export function Area({ label, ...p }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <label className="block space-y-1"><span className="text-xs font-semibold text-muted-foreground">{label}</span><textarea rows={3} {...p} className={inputCls} /></label>;
}
export function Select({ label, children, ...p }: { label?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const el = <select {...p} className={inputCls}>{children}</select>;
  return label ? <label className="block space-y-1"><span className="text-xs font-semibold text-muted-foreground">{label}</span>{el}</label> : el;
}
export const Th = ({ children }: { children?: ReactNode }) => <th className="whitespace-nowrap px-3 py-2 text-left text-xs font-semibold uppercase text-muted-foreground">{children}</th>;
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => <td className={cn("px-3 py-2 align-middle", className)}>{children}</td>;
export function Table({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-2xl border bg-card"><table className="w-full text-sm [&_tbody_tr]:border-t [&_tbody_tr:hover]:bg-muted/50">{children}</table></div>;
}
export const Empty = ({ text }: { text: string }) => <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">{text}</div>;
export const Loading = () => <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />)}</div>;
/** Supabase errors are plain objects ({ message, code }), so String() would print "[object Object]". */
export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof (error as { message: unknown }).message === "string") return (error as { message: string }).message;
  return typeof error === "string" ? error : "Noma'lum xato";
}
export const ErrorBox = ({ error }: { error: unknown }) => <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">Xatolik: {errorText(error)}</div>;

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto overscroll-contain bg-foreground/40 p-2 sm:p-4" onClick={onClose}>
      <div className="my-2 w-full max-w-3xl rounded-2xl bg-background p-4 shadow-2xl sm:my-8 sm:p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose} className="-mr-2 grid h-10 w-10 place-items-center rounded-lg text-2xl text-muted-foreground hover:bg-muted" aria-label="Yopish">×</button></div>
        {children}
      </div>
    </div>
  );
}
export const ORDER_STATUSES = [
  ["new", "Yangi"], ["pending", "Tasdiqlash kutilmoqda"], ["confirmed", "Tasdiqlandi"], ["processing", "Tayyorlanmoqda"],
  ["ready", "Yetkazishga tayyor"], ["delivered", "Yetkazildi"], ["cancelled", "Bekor qilindi"],
] as const;
export const statusLabel = (s: string) => ORDER_STATUSES.find(([k]) => k === s)?.[1] ?? s;
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
