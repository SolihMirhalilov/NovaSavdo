ALTER TABLE public.orders ADD COLUMN is_paid boolean NOT NULL DEFAULT false, ADD COLUMN customer_contacted boolean NOT NULL DEFAULT false;
ALTER TABLE public.order_items ADD COLUMN delivery_stage text NOT NULL DEFAULT 'china' CHECK (delivery_stage IN ('china','cargo','delivered')), ADD COLUMN china_departed_at date;
CREATE TABLE public.finance_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entry_date date NOT NULL DEFAULT CURRENT_DATE,
 direction text NOT NULL CHECK (direction IN ('income','expense')),
 category text NOT NULL CHECK (category IN ('income','opex','marketing','logistic','purchase','other')),
 amount numeric(14,2) NOT NULL CHECK (amount > 0),
 note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_entries TO authenticated;
GRANT ALL ON public.finance_entries TO service_role;
ALTER TABLE public.finance_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin finance" ON public.finance_entries FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));