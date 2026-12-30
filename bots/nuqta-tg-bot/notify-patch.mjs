// Sends shops their new orders in Telegram (nuqta-tg-bot).
// 1. A shop presses «Подключить Telegram» in its cabinet and sends the bot «/start seller_<code>».
//    The bot links that chat to the shop (db function bot_link_seller_chat) and answers with the shop name.
//    This works from any chat: shops are not in ALLOWED_CHATS and get nothing else from the bot.
// 2. Every minute (Cron Trigger «* * * * *» on the worker) the bot takes new order parts of linked shops
//    (db function bot_take_seller_notifications marks them sent) and messages each shop.
// Needs db/seller-tools.sql in Supabase. Apply like seller-patch.mjs: download the current script,
// run patchNotify(src), `node --check`, upload with the same bindings, then add the Cron Trigger.
// Every anchor must match exactly once, otherwise the patch throws and nothing should be uploaded.

const edits = [
  {
    // 1. «/start seller_<code>» before the allowed-chats check
    find: `    if (!allowed.includes(String(chatId))) {`,
    repl: `    const startSeller = /^\\/start\\s+seller_([a-f0-9]{16})$/.exec(String(update.message?.text || "").trim());
    if (startSeller) {
      ctx.waitUntil(linkSellerChat(env, startSeller[1], chatId).catch((e) => console.log("seller link failed", String(e))));
      return new Response("ok");
    }
    if (!allowed.includes(String(chatId))) {`,
  },
  {
    // 2. the cron handler next to fetch
    find: `    return new Response("ok");\n  },\n};\n\nexport class ChatDO {`,
    repl: `    return new Response("ok");
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendSellerOrders(env).catch((e) => console.log("seller orders failed", String(e))));
  },
};

// ---------- shops: new-order alerts ----------
async function linkSellerChat(env, code, chatId) {
  const name = await sb(env).rest("rpc/bot_link_seller_chat", {
    method: "POST",
    body: JSON.stringify({ _code: code, _chat: chatId }),
  });
  const text = name
    ? \`✅ Готово. Сюда будут приходить новые заказы магазина «\${esc(name)}».\`
    : "Ссылка устарела или уже использована. Откройте кабинет продавца и нажмите «Подключить Telegram» ещё раз.";
  await tg(env, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML" });
}

async function sendSellerOrders(env) {
  const rows = await sb(env).rest("rpc/bot_take_seller_notifications", {
    method: "POST",
    body: JSON.stringify({ _limit: 50 }),
  });
  const site = String(env.SITE_URL || "").replace(/\\/+$/, "");
  for (const r of rows || []) {
    const lines = (r.items || []).map((i) => {
      const opt = [i.size, i.color].filter(Boolean).join(", ");
      return \`• \${esc(i.name)}\${opt ? \` (\${esc(opt)})\` : ""} × \${i.quantity}\`;
    });
    const text = [\`🛍 Новый заказ #\${r.order_number} — \${esc(r.seller_name)}\`, "", ...lines, "", \`Сумма: \${fmt(Number(r.total))} сум\`];
    if (!r.is_own) text.push("Привезите вещь на склад Nuqta в течение 24 часов.");
    if (site) text.push(\`Кабинет: \${site}/seller\`);
    await tg(env, "sendMessage", { chat_id: r.chat_id, text: text.join("\\n"), parse_mode: "HTML", disable_web_page_preview: true }).catch((e) =>
      console.log("seller order message failed", r.part_id, String(e)),
    );
  }
}

export class ChatDO {`,
  },
];

export function patchNotify(src) {
  if (src.includes("async function sendSellerOrders(")) throw new Error("already patched");
  let out = src;
  for (const e of edits) {
    const n = out.split(e.find).length - 1;
    if (n !== 1) throw new Error(`patch anchor found ${n} times: ${e.find.slice(0, 40)}`);
    out = out.replace(e.find, () => e.repl);
  }
  return out;
}
