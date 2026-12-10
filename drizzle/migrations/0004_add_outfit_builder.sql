ALTER TABLE public.products
  ADD COLUMN outfit_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN outfit_category text,
  ADD COLUMN outfit_default_position text NOT NULL DEFAULT 'auto',
  ADD COLUMN outfit_default_scale numeric NOT NULL DEFAULT 1,
  ADD COLUMN outfit_layer_priority integer NOT NULL DEFAULT 0;

ALTER TABLE public.products
  ADD CONSTRAINT products_outfit_scale_check CHECK (outfit_default_scale BETWEEN 0.5 AND 2),
  ADD CONSTRAINT products_outfit_position_check CHECK (outfit_default_position IN ('auto','center','left','right','top','bottom'));

CREATE TABLE public.product_outfit_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, color)
);
GRANT SELECT ON public.product_outfit_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_outfit_images TO authenticated;
GRANT ALL ON public.product_outfit_images TO service_role;
ALTER TABLE public.product_outfit_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public outfit images read" ON public.product_outfit_images FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin outfit images write" ON public.product_outfit_images FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX product_outfit_images_product_idx ON public.product_outfit_images(product_id);

CREATE TABLE public.outfit_discount_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  discount_percentage integer NOT NULL CHECK (discount_percentage BETWEEN 1 AND 90),
  required_categories text[] NOT NULL DEFAULT '{}',
  required_product_ids uuid[] NOT NULL DEFAULT '{}',
  additional_categories text[] NOT NULL DEFAULT '{}',
  minimum_quantity integer NOT NULL DEFAULT 1 CHECK (minimum_quantity BETWEEN 1 AND 50),
  discount_scope text NOT NULL DEFAULT 'entire' CHECK (discount_scope IN ('entire','qualifying')),
  priority integer NOT NULL DEFAULT 0,
  starts_at date NOT NULL DEFAULT CURRENT_DATE,
  ends_at date NOT NULL DEFAULT '2099-12-31',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at >= starts_at)
);
GRANT SELECT ON public.outfit_discount_rules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.outfit_discount_rules TO authenticated;
GRANT ALL ON public.outfit_discount_rules TO service_role;
ALTER TABLE public.outfit_discount_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public active outfit discounts read" ON public.outfit_discount_rules FOR SELECT TO anon USING (is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE);
CREATE POLICY "admin outfit discounts read" ON public.outfit_discount_rules FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR (is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE));
CREATE POLICY "admin outfit discounts write" ON public.outfit_discount_rules FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX outfit_discount_rules_active_idx ON public.outfit_discount_rules(is_active, starts_at, ends_at, priority DESC);

INSERT INTO public.outfit_discount_rules
  (name, discount_percentage, required_categories, minimum_quantity, discount_scope, priority, starts_at, ends_at)
VALUES
  ('Верхняя одежда и низ — 8%', 8, '{outerwear,bottoms}', 2, 'entire', 10, CURRENT_DATE, '2099-12-31'),
  ('Образ из трёх вещей — 10%', 10, '{outerwear,bottoms,tops}', 3, 'entire', 20, CURRENT_DATE, '2099-12-31'),
  ('Образ с обувью — 12%', 12, '{outerwear,bottoms,tops,shoes}', 4, 'entire', 30, CURRENT_DATE, '2099-12-31'),
  ('Полный образ — 15%', 15, '{outerwear,bottoms,tops,shoes}', 5, 'entire', 40, CURRENT_DATE, '2099-12-31');

CREATE TABLE public.saved_outfits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  selected_items jsonb NOT NULL DEFAULT '[]',
  composition_data jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_outfits TO authenticated;
GRANT ALL ON public.saved_outfits TO service_role;
ALTER TABLE public.saved_outfits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own saved outfits read" ON public.saved_outfits FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own saved outfits insert" ON public.saved_outfits FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own saved outfits update" ON public.saved_outfits FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own saved outfits delete" ON public.saved_outfits FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX saved_outfits_user_idx ON public.saved_outfits(user_id, updated_at DESC);

ALTER TABLE public.order_items
  ADD COLUMN original_price numeric,
  ADD COLUMN outfit_rule_id uuid REFERENCES public.outfit_discount_rules(id) ON DELETE SET NULL,
  ADD COLUMN outfit_discount_percent integer NOT NULL DEFAULT 0 CHECK (outfit_discount_percent BETWEEN 0 AND 90);
UPDATE public.order_items SET original_price = price WHERE original_price IS NULL;

CREATE OR REPLACE FUNCTION public.outfit_category_matches(_required text, _actual text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(coalesce(_required,'')) = lower(coalesce(_actual,''))
    OR (lower(_required) = 'tops' AND lower(_actual) IN ('tops','shirts','t-shirts','sweaters'))
    OR (lower(_required) = 'bottoms' AND lower(_actual) IN ('bottoms','pants','jeans'))
    OR (lower(_required) = 'outerwear' AND lower(_actual) IN ('outerwear','jackets','blazers','coats'))
    OR (lower(_required) IN ('hats','caps-hats') AND lower(_actual) IN ('hats','caps-hats'));
$$;

CREATE OR REPLACE FUNCTION public.quote_outfit(_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  it jsonb; p record; r record; best record; normalized jsonb := '[]'::jsonb;
  _qty integer; _color text; _size text; _original numeric := 0; _base numeric := 0;
  _final numeric := 0; _unit numeric; _qualifies boolean; _result_items jsonb := '[]'::jsonb;
BEGIN
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 50 THEN
    RAISE EXCEPTION 'invalid_outfit';
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (it->>'quantity')::integer;
    IF _qty IS NULL OR _qty < 1 OR _qty > 20 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
    _color := left(coalesce(it->>'color',''),30);
    _size := nullif(left(coalesce(it->>'size',''),30),'');
    SELECT pr.id, pr.name_ru, pr.price, pr.sizes, pr.colors, pr.outfit_category, i.quantity AS stock
      INTO p FROM public.products pr JOIN public.inventory i ON i.product_id = pr.id
      WHERE pr.id = (it->>'productId')::uuid AND pr.is_active AND pr.outfit_enabled;
    IF NOT FOUND THEN RAISE EXCEPTION 'outfit_product_unavailable'; END IF;
    IF p.stock < _qty THEN RAISE EXCEPTION 'out_of_stock:%', p.name_ru; END IF;
    IF array_length(p.sizes,1) IS NOT NULL AND (_size IS NULL OR NOT _size = ANY(p.sizes)) THEN RAISE EXCEPTION 'invalid_size'; END IF;
    IF array_length(p.colors,1) IS NOT NULL AND (_color = '' OR NOT _color = ANY(p.colors)) THEN RAISE EXCEPTION 'invalid_color'; END IF;
    IF array_length(p.colors,1) IS NULL THEN _color := ''; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.product_outfit_images oi WHERE oi.product_id = p.id AND oi.color = _color) THEN
      RAISE EXCEPTION 'outfit_image_missing';
    END IF;
    normalized := normalized || jsonb_build_object('productId',p.id,'color',_color,'size',_size,'quantity',_qty,'originalPrice',p.price,'category',p.outfit_category);
    _original := _original + p.price * _qty;
  END LOOP;

  FOR r IN SELECT * FROM public.outfit_discount_rules WHERE is_active AND starts_at <= CURRENT_DATE AND ends_at >= CURRENT_DATE LOOP
    IF (SELECT coalesce(sum((it->>'quantity')::integer),0) FROM jsonb_array_elements(normalized) it) < r.minimum_quantity THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(r.required_categories) req
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(normalized) it WHERE public.outfit_category_matches(req, it->>'category'))
    ) THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(r.additional_categories) req
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(normalized) it WHERE public.outfit_category_matches(req, it->>'category'))
    ) THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(r.required_product_ids) req
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(normalized) it WHERE (it->>'productId')::uuid = req)
    ) THEN CONTINUE; END IF;
    IF best.id IS NULL OR r.discount_percentage > best.discount_percentage OR (r.discount_percentage = best.discount_percentage AND r.priority > best.priority) THEN
      best := r;
    END IF;
  END LOOP;

  IF best.id IS NOT NULL THEN
    FOR it IN SELECT * FROM jsonb_array_elements(normalized) LOOP
      _qualifies := best.discount_scope = 'entire'
        OR EXISTS (SELECT 1 FROM unnest(best.required_categories || best.additional_categories) cat WHERE public.outfit_category_matches(cat, it->>'category'))
        OR (it->>'productId')::uuid = ANY(best.required_product_ids)
        OR (cardinality(best.required_categories || best.additional_categories || best.required_product_ids) = 0 AND best.minimum_quantity > 1);
      IF _qualifies THEN _base := _base + (it->>'originalPrice')::numeric * (it->>'quantity')::integer; END IF;
    END LOOP;
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(normalized) LOOP
    _qualifies := best.id IS NOT NULL AND (best.discount_scope = 'entire'
      OR EXISTS (SELECT 1 FROM unnest(best.required_categories || best.additional_categories) cat WHERE public.outfit_category_matches(cat, it->>'category'))
      OR (it->>'productId')::uuid = ANY(best.required_product_ids)
      OR (cardinality(best.required_categories || best.additional_categories || best.required_product_ids) = 0 AND best.minimum_quantity > 1));
    _unit := round((it->>'originalPrice')::numeric * CASE WHEN _qualifies THEN 1 - best.discount_percentage / 100.0 ELSE 1 END);
    _final := _final + _unit * (it->>'quantity')::integer;
    _result_items := _result_items || jsonb_build_object(
      'productId',it->>'productId','color',it->>'color','size',it->>'size','quantity',it->>'quantity',
      'originalPrice',it->>'originalPrice','unitPrice',_unit
    );
  END LOOP;

  RETURN jsonb_build_object(
    'items',_result_items,'originalTotal',_original,'total',_final,'savings',_original-_final,
    'ruleId',CASE WHEN best.id IS NULL THEN NULL ELSE best.id END,
    'discountPercentage',coalesce(best.discount_percentage,0)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.quote_outfit(jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.quote_outfit(jsonb) TO anon, authenticated, service_role;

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
BEGIN
  _name := btrim(coalesce(_name,'')); _phone := btrim(coalesce(_phone,''));
  IF char_length(_name) < 2 OR char_length(_name) > 80 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF _phone !~ '^\+998[0-9]{9}$' THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 50 THEN RAISE EXCEPTION 'empty_cart'; END IF;
  _address := nullif(left(btrim(coalesce(_address,'')),300),''); _comment := nullif(left(btrim(coalesce(_comment,'')),500),'');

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

    _unit := p.price; _rule := NULL; _percent := 0;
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

    UPDATE inventory SET quantity = quantity - _qty, updated_at = now() WHERE product_id = p.id;
    UPDATE products SET popularity = popularity + _qty WHERE id = p.id;
    INSERT INTO order_items(order_id,product_id,name,price,original_price,quantity,size,color,outfit_rule_id,outfit_discount_percent)
      VALUES (_order,p.id,p.name_ru,_unit,p.price,_qty,left(it->>'size',30),left(it->>'color',30),_rule,_percent);
    _total := _total + _unit * _qty;
  END LOOP;
  UPDATE orders SET total=_total WHERE id=_order;
  RETURN jsonb_build_object('id',_order,'number',_num,'total',_total);
END;
$$;
REVOKE ALL ON FUNCTION public.place_order(text,text,text,text,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(text,text,text,text,jsonb) TO anon, authenticated, service_role;

CREATE TRIGGER product_outfit_images_touch BEFORE UPDATE ON public.product_outfit_images FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER outfit_discount_rules_touch BEFORE UPDATE ON public.outfit_discount_rules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER saved_outfits_touch BEFORE UPDATE ON public.saved_outfits FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();