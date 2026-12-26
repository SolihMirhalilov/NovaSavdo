-- Quantity discount: the more items in one order, the bigger the discount on the whole order.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
--
-- 1) New table quantity_discount_tiers: "from N items -> X%". The admin edits it at /admin/quantity-discounts.
-- 2) order_items gets quantity_discount_percent, so each order line shows which discount it got.
-- 3) place_order counts all items in the order (looks included) and picks the best active tier.
--    Each item gets the bigger of its look discount and the quantity discount; they never add up.
-- Nothing else changes: the look discount, stock and cancellation work as before.

CREATE TABLE IF NOT EXISTS public.quantity_discount_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  minimum_quantity integer NOT NULL CHECK (minimum_quantity BETWEEN 2 AND 999),
  discount_percentage integer NOT NULL CHECK (discount_percentage BETWEEN 1 AND 90),
  is_active boolean NOT NULL DEFAULT true,
  starts_at date NOT NULL DEFAULT CURRENT_DATE,
  ends_at date NOT NULL DEFAULT '2099-12-31',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at >= starts_at)
);
GRANT SELECT ON public.quantity_discount_tiers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.quantity_discount_tiers TO authenticated;
GRANT ALL ON public.quantity_discount_tiers TO service_role;
ALTER TABLE public.quantity_discount_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public active quantity tiers read" ON public.quantity_discount_tiers;
CREATE POLICY "public active quantity tiers read" ON public.quantity_discount_tiers FOR SELECT TO anon
  USING (is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE);
DROP POLICY IF EXISTS "admin quantity tiers read" ON public.quantity_discount_tiers;
CREATE POLICY "admin quantity tiers read" ON public.quantity_discount_tiers FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR (is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE));
DROP POLICY IF EXISTS "admin quantity tiers write" ON public.quantity_discount_tiers;
CREATE POLICY "admin quantity tiers write" ON public.quantity_discount_tiers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP TRIGGER IF EXISTS quantity_discount_tiers_touch ON public.quantity_discount_tiers;
CREATE TRIGGER quantity_discount_tiers_touch BEFORE UPDATE ON public.quantity_discount_tiers
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS quantity_discount_percent integer NOT NULL DEFAULT 0
  CHECK (quantity_discount_percent BETWEEN 0 AND 90);

-- Best active tier for an order of _count items; 0 when none applies.
CREATE OR REPLACE FUNCTION public.quantity_discount_for(_count integer)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(max(discount_percentage), 0) FROM public.quantity_discount_tiers
  WHERE is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE AND minimum_quantity <= _count;
$$;
REVOKE ALL ON FUNCTION public.quantity_discount_for(integer) FROM public;
GRANT EXECUTE ON FUNCTION public.quantity_discount_for(integer) TO anon, authenticated, service_role;

-- Same as before, plus the quantity discount (marked "-- qty").
CREATE OR REPLACE FUNCTION public.place_order(_name text, _phone text, _address text, _comment text, _items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _cust uuid; _order uuid; _num bigint; _total numeric := 0; it jsonb; p record; _qty integer;
  _group text; _group_items jsonb; _quote jsonb; _priced jsonb; _groups jsonb := '{}'::jsonb;
  _unit numeric; _rule uuid; _percent integer := 0;
  _count integer := 0; _qty_percent integer := 0; _qty_unit numeric; _line_qty_percent integer; -- qty
BEGIN
  _name := btrim(coalesce(_name,'')); _phone := btrim(coalesce(_phone,''));
  IF char_length(_name) < 2 OR char_length(_name) > 80 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF _phone !~ '^\+998[0-9]{9}$' THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 50 THEN RAISE EXCEPTION 'empty_cart'; END IF;
  _address := nullif(left(btrim(coalesce(_address,'')),300),''); _comment := nullif(left(btrim(coalesce(_comment,'')),500),'');

  -- qty: count every item in the order, then pick the best active tier.
  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (it->>'quantity')::integer;
    IF _qty IS NULL OR _qty < 1 OR _qty > 999 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
    _count := _count + _qty;
  END LOOP;
  _qty_percent := public.quantity_discount_for(_count);

  INSERT INTO customers(phone,name,address,user_id) VALUES (_phone,_name,_address,auth.uid())
  ON CONFLICT (phone) DO UPDATE SET name=excluded.name, address=coalesce(excluded.address,customers.address), user_id=coalesce(customers.user_id, excluded.user_id)
  RETURNING id INTO _cust;
  INSERT INTO orders(customer_id,user_id,customer_name,phone,address,comment,total) VALUES (_cust,auth.uid(),_name,_phone,_address,_comment,0)
  RETURNING id, number INTO _order, _num;
  UPDATE customers SET orders_count = (SELECT count(*) FROM orders WHERE customer_id = _cust) WHERE id = _cust;

  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (it->>'quantity')::integer;
    IF _qty IS NULL OR _qty < 1 OR _qty > 999 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
    SELECT pr.id, pr.name_ru, pr.price, i.quantity AS stock INTO p
      FROM products pr JOIN inventory i ON i.product_id = pr.id
      WHERE pr.id = (it->>'productId')::uuid AND pr.is_active FOR UPDATE OF i;
    IF NOT FOUND THEN RAISE EXCEPTION 'product_unavailable'; END IF;
    IF p.stock < _qty THEN RAISE EXCEPTION 'out_of_stock:%', p.name_ru; END IF;

    _unit := p.price; _rule := NULL; _percent := 0; _line_qty_percent := 0;
    _group := nullif(left(coalesce(it->>'outfitGroupId',''),80),'');
    IF _group IS NOT NULL THEN
      IF NOT _groups ? _group THEN
        SELECT jsonb_agg(value) INTO _group_items FROM jsonb_array_elements(_items) WHERE value->>'outfitGroupId' = _group;
        _quote := public.quote_outfit(_group_items);
        _groups := jsonb_set(_groups, ARRAY[_group], _quote);
      ELSE
        _quote := _groups->_group;
      END IF;
      SELECT value INTO _priced FROM jsonb_array_elements(_quote->'items')
        WHERE value->>'productId' = it->>'productId'
          AND coalesce(value->>'color','') = coalesce(it->>'color','')
          AND coalesce(value->>'size','') = coalesce(it->>'size','') LIMIT 1;
      IF _priced IS NULL THEN RAISE EXCEPTION 'invalid_outfit'; END IF;
      _unit := (_priced->>'unitPrice')::numeric;
      _rule := nullif(_quote->>'ruleId','')::uuid;
      _percent := coalesce((_quote->>'discountPercentage')::integer,0);
    END IF;

    -- qty: the bigger discount wins; the two never add up.
    IF _qty_percent > 0 THEN
      _qty_unit := round(p.price * (100 - _qty_percent) / 100.0);
      IF _qty_unit < _unit THEN
        _unit := _qty_unit; _rule := NULL; _percent := 0; _line_qty_percent := _qty_percent;
      END IF;
    END IF;

    UPDATE inventory SET quantity = quantity - _qty, updated_at = now() WHERE product_id = p.id;
    UPDATE products SET popularity = popularity + _qty WHERE id = p.id;
    INSERT INTO order_items(order_id,product_id,name,price,original_price,quantity,size,color,outfit_rule_id,outfit_discount_percent,quantity_discount_percent)
      VALUES (_order,p.id,p.name_ru,_unit,p.price,_qty,left(it->>'size',30),left(it->>'color',30),_rule,_percent,_line_qty_percent);
    _total := _total + _unit * _qty;
  END LOOP;
  UPDATE orders SET total=_total WHERE id=_order;
  RETURN jsonb_build_object('id',_order,'number',_num,'total',_total,'quantityDiscountPercent',_qty_percent,'itemCount',_count);
END;
$$;
REVOKE ALL ON FUNCTION public.place_order(text,text,text,text,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(text,text,text,text,jsonb) TO anon, authenticated, service_role;

-- Starting scale (change it later at /admin/quantity-discounts). Added only when the table is empty.
INSERT INTO public.quantity_discount_tiers (minimum_quantity, discount_percentage)
SELECT * FROM (VALUES (3, 5), (5, 8), (8, 12)) AS v(minimum_quantity, discount_percentage)
WHERE NOT EXISTS (SELECT 1 FROM public.quantity_discount_tiers);
