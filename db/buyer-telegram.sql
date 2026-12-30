-- Order steps to the buyer in Telegram (vision doc, MVP 1: «Каждый этап приходит в Telegram»).
-- 1. After the order (or in «Мои заказы») the buyer taps «Получать этапы в Telegram». The site asks
--    order_telegram_code(order, phone) for a one-time code and opens t.me/<bot>?start=order_<code>.
-- 2. The bot links that chat to the order (bot_link_order_chat) and answers with the order number.
-- 3. Every minute the bot's Cron Trigger (the same scheduled() that sends shops their orders,
--    bots/nuqta-tg-bot/buyer-patch.mjs) calls bot_take_buyer_steps: linked orders whose step moved on
--    since the last message, each handed out once. Nothing is queued by triggers, so place_order and
--    the admin pages stay as they are.
-- Steps, as in src/lib/orderStages.ts: 0 received, 1 confirmed, 2 bought in China (left China),
-- 3 in cargo, 4 delivered, -1 cancelled. The order is as far as its slowest item.
-- Needs db/order-stages.sql. Safe to run twice. Rollback: db/buyer-telegram-rollback.sql.

create table if not exists public.order_telegram (
  order_id uuid primary key references public.orders(id) on delete cascade,
  chat_id bigint not null,
  last_step smallint not null default 0,
  linked_at timestamptz not null default now(),
  notified_at timestamptz
);
create table if not exists public.order_telegram_codes (
  code text primary key check (code ~ '^[a-f0-9]{16}$'),
  order_id uuid not null references public.orders(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);
alter table public.order_telegram enable row level security;
alter table public.order_telegram_codes enable row level security;
revoke all on public.order_telegram, public.order_telegram_codes from anon, authenticated;
grant all on public.order_telegram, public.order_telegram_codes to service_role;
grant select on public.order_telegram to authenticated;
drop policy if exists "order telegram admin read" on public.order_telegram;
create policy "order telegram admin read" on public.order_telegram for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Where the order is now, the same rule as orderStep() in src/lib/orderStages.ts.
create or replace function public.order_buyer_step(_order uuid) returns smallint
language sql stable security definer set search_path = public as $$
  select case
    when o.status = 'cancelled' then -1
    when o.status = 'delivered' then 4
    else coalesce((
      select min(case
        when i.delivery_stage = 'delivered' then 4
        when i.delivery_stage = 'cargo' then 3
        when i.china_departed_at is not null then 2
        when o.status in ('new', 'pending') then 0
        else 1 end)
      from order_items i where i.order_id = o.id),
      case when o.status in ('new', 'pending') then 0 else 1 end)
  end::smallint
  from orders o where o.id = _order
$$;
revoke all on function public.order_buyer_step(uuid) from public, anon, authenticated;
grant execute on function public.order_buyer_step(uuid) to service_role;

-- Buyer's device: a one-time code for «/start order_<code>». The phone must match, like my_order_statuses.
create or replace function public.order_telegram_code(_order uuid, _phone text) returns text
language plpgsql security definer set search_path = public as $$
declare _code text := substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 16);
begin
  if not exists (select 1 from orders where id = _order and phone = btrim(coalesce(_phone, '')) and status <> 'cancelled') then
    raise exception 'order_not_found';
  end if;
  delete from order_telegram_codes where order_id = _order or expires_at < now();
  insert into order_telegram_codes(code, order_id) values (_code, _order);
  return _code;
end $$;
revoke all on function public.order_telegram_code(uuid, text) from public;
grant execute on function public.order_telegram_code(uuid, text) to anon, authenticated, service_role;

-- Bot (service key only): link the chat that sent «/start order_<code>». Returns the order number and
-- step, or null when the code is unknown or expired. The current step is taken as already told.
create or replace function public.bot_link_order_chat(_code text, _chat bigint)
returns table(order_number bigint, step smallint)
language plpgsql security definer set search_path = public as $$
declare _order uuid; _step smallint;
begin
  delete from order_telegram_codes where code = lower(btrim(coalesce(_code, ''))) and expires_at > now()
  returning order_id into _order;
  if _order is null or _chat is null then return; end if;
  _step := public.order_buyer_step(_order);
  insert into order_telegram(order_id, chat_id, last_step) values (_order, _chat, greatest(_step, 0))
    on conflict (order_id) do update set chat_id = excluded.chat_id, linked_at = now();
  return query select o.number, _step from orders o where o.id = _order;
end $$;
revoke all on function public.bot_link_order_chat(text, bigint) from public, anon, authenticated;
grant execute on function public.bot_link_order_chat(text, bigint) to service_role;

-- Bot (service key only): linked orders whose step moved on (or that were cancelled) since the last
-- message, each handed out once. Orders older than 60 days are left alone.
create or replace function public.bot_take_buyer_steps(_limit integer default 20)
returns table(order_id uuid, chat_id bigint, order_number bigint, step smallint, items jsonb)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with cur as (
    select t.order_id, t.chat_id, t.last_step, public.order_buyer_step(t.order_id) as now_step
      from order_telegram t join orders o on o.id = t.order_id
     where o.created_at > now() - interval '60 days' and t.last_step between 0 and 3
     for update of t skip locked),
  moved as (
    select * from cur where now_step > last_step or now_step = -1
     limit least(greatest(coalesce(_limit, 20), 1), 50)),
  upd as (
    update order_telegram t set last_step = case when m.now_step = -1 then 9 else m.now_step end, notified_at = now()
      from moved m where t.order_id = m.order_id returning t.order_id)
  select m.order_id, m.chat_id, o.number, m.now_step,
         coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'color', i.color, 'quantity', i.quantity))
                     from order_items i where i.order_id = m.order_id), '[]'::jsonb)
    from moved m join upd u on u.order_id = m.order_id join orders o on o.id = m.order_id;
end $$;
revoke all on function public.bot_take_buyer_steps(integer) from public, anon, authenticated;
grant execute on function public.bot_take_buyer_steps(integer) to service_role;
