do $$
declare _t text;
begin
  foreach _t in array array['products','inventory','product_variants','sellers','seller_members','seller_orders','seller_payouts','seller_discounts','seller_promo_codes'] loop
    if to_regclass('public.' || _t) is not null then
      execute format('drop trigger if exists log_activity on public.%I', _t);
    end if;
  end loop;
end;
$$;
drop function if exists public.log_activity();
drop table if exists public.activity_log;
