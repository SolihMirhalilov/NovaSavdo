# nuqta-tg-bot: shop choice

The bot's code is deployed only in Cloudflare (worker `nuqta-tg-bot`); it is not in this repo.
`seller-patch.mjs` adds a «🏪 Магазин: XWAY / EMERALDS» button to the product card.

- New products get the shop shown on the button (XWAY by default).
- An existing product changes shop only when the button was pressed, so a move made in the admin stays.
- Run `db/sellers.sql` in Supabase first: the patch looks the shop up in `sellers` by slug.

Deploy (only after the owner's go-ahead): download the current script, run `patchSellers(src)`,
`node --check` the result, upload it with the same bindings. If any anchor is not found exactly once,
the patch throws and nothing should be uploaded.
