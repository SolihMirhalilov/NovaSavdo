# nuqta-tg-bot: shop choice

The bot's code is deployed only in Cloudflare (worker `nuqta-tg-bot`); it is not in this repo.
`seller-patch.mjs` adds a «🏪 Магазин: XWAY / EMERALDS» button to the product card.

- New products get the shop shown on the button (XWAY by default).
- An existing product changes shop only when the button was pressed, so a move made in the admin stays.
- Run `db/sellers.sql` in Supabase first: the patch looks the shop up in `sellers` by slug.

Deploy (only after the owner's go-ahead): download the current script, run `patchSellers(src)`,
`node --check` the result, upload it with the same bindings. If any anchor is not found exactly once,
the patch throws and nothing should be uploaded.

# nuqta-tg-bot: new orders for shops

`notify-patch.mjs` lets a shop get its new orders in Telegram.

- In the cabinet («Магазин» → «Подключить Telegram») the shop gets a one-time command `/start seller_<code>`
  and sends it to the bot. The bot links that chat to the shop. Shops are not added to `ALLOWED_CHATS` and
  get nothing else from the bot.
- Every minute the bot takes new order parts of linked shops and sends each shop what was ordered (size,
  colour, quantity, sum) and the 24-hour deadline to bring the item to the warehouse.
- Run `db/seller-tools.sql` in Supabase first (after `db/sellers.sql`).

Deploy (only after the owner's go-ahead): download the current script, run `patchSellers` and/or
`patchNotify`, `node --check` the result, upload it with the same bindings, then add a Cron Trigger
`* * * * *` to the worker. Without the trigger shops can link their chat but get no orders.
Checked on 30 Dec against the live script: all anchors match once, alone and after `patchSellers`.
