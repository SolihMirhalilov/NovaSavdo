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

`notify-patch.mjs` gives every shop a Telegram group for its orders.

- The owner makes a group per shop and adds the shop's people. In the main admin («Продавцы» →
  «Подключить группу») he gets a t.me `startgroup` link for @nuqtamarket_bot (`SELLER_ALERT_BOT` in
  `src/lib/sellerTools.ts`) and the same one-time command `/start@nuqtamarket_bot seller_<code>`. Opening the
  link and picking the group, or sending the command there, links that group to the shop. Shop groups are not
  added to `ALLOWED_CHATS` and get nothing else from the bot.
- Every minute the bot takes new order parts of linked shops and posts each one to the group: what was
  ordered (size, colour, quantity), the sum, the buyer's first name (no phone, no address) and the 24-hour
  deadline, with the buttons «Привёз на склад» (part → handed_over) and «Нет в наличии» (part → rejected).
  The button edits the message with who pressed it and when.
- From 21:00 Tashkent time the same run posts the day's report to each group once: orders, items, revenue,
  views, look shows, parts still to bring, and what is running low.
- When a group turns into a supergroup Telegram gives it a new id; the bot moves the link by itself.
- Run `db/seller-tools.sql` in Supabase first (after `db/sellers.sql`).

Before deploy, open the worker's /status page and check that it says «бот @nuqtamarket_bot» and that messages
come to Cloudflare; otherwise the groups would be linked to a bot that does not run this patch.

Deploy (only after the owner's go-ahead): download the current script, run `patchSellers` and/or
`patchNotify`, `node --check` the result, upload it with the same bindings, then add a Cron Trigger
`* * * * *` to the worker. Without the trigger groups can be linked but get no orders and no reports.
Checked on 30 Dec against the live script: all anchors match once, alone and after `patchSellers`.
