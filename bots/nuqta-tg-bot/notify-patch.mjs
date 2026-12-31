// A Telegram group per shop for its orders (nuqta-tg-bot).
// 1. The owner makes a group for a shop, adds the bot, presses «Подключить группу» in the admin and sends the
//    command «/start seller_<code>» to the group (or opens the t.me «startgroup» link). The bot links that
//    group to the shop (db function bot_link_seller_chat). This works from any chat: shop groups are not in
//    ALLOWED_CHATS and get nothing else from the bot.
// 2. Every minute (Cron Trigger «* * * * *» on the worker) the bot takes new order parts of linked shops
//    (db function bot_take_seller_notifications marks them sent) and posts each one to the shop's group with
//    the buttons «Привёз на склад» and «Нет в наличии» (db function bot_seller_part_action).
// 3. From 21:00 Tashkent time the same run posts the day's report to each group once (bot_take_daily_reports).
// Needs db/seller-tools.sql in Supabase. Apply like seller-patch.mjs: download the current script,
// run patchNotify(src), `node --check`, upload with the same bindings, then add the Cron Trigger.
// Every anchor must match exactly once, otherwise the patch throws and nothing should be uploaded.

const edits = [
  {
    // 1. «/start seller_<code>» before the allowed-chats check
    find: `    if (!allowed.includes(String(chatId))) {`,
    repl: `    const startSeller = /^\\/start\\s+seller_([a-f0-9]{16})$/.exec(String(update.message?.text || "").trim().replace(/^\\/start@\\w+/, "/start"));
    if (startSeller) {
      ctx.waitUntil(linkSellerChat(env, startSeller[1], chatId).catch((e) => console.log("seller link failed", String(e))));
      return new Response("ok");
    }
    // «/menu» in a shop's group (or a private chat that isn't the owner's): the seller's buttons.
    if (!allowed.includes(String(chatId)) && /^\\/(menu|menyu)(@\\w+)?$/i.test(String(update.message?.text || "").trim())) {
      ctx.waitUntil(sellerMenu(env, chatId).catch((e) => console.log("seller menu failed", String(e))));
      return new Response("ok");
    }
    if (update.message?.migrate_to_chat_id) {
      ctx.waitUntil(
        sb(env).rest("rpc/bot_move_seller_chat", { method: "POST", body: JSON.stringify({ _from: chatId, _to: update.message.migrate_to_chat_id }) })
          .catch((e) => console.log("seller chat move failed", String(e))),
      );
    }
    if (/^sp:[dx]:[0-9a-f-]{36}$/.test(String(update.callback_query?.data || ""))) {
      ctx.waitUntil(sellerPartButton(env, update.callback_query).catch((e) => console.log("seller button failed", String(e))));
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
    ctx.waitUntil(sendSellerReports(env).catch((e) => console.log("seller reports failed", String(e))));
  },
};

// ---------- shops: new-order alerts ----------
async function linkSellerChat(env, code, chatId) {
  const name = await sb(env).rest("rpc/bot_link_seller_chat", {
    method: "POST",
    body: JSON.stringify({ _code: code, _chat: chatId }),
  });
  const text = name
    ? \`✅ Tayyor. «\${esc(name)}» do'konining yangi buyurtmalari shu yerga «Omborga olib keldim» va «Mavjud emas» tugmalari bilan keladi, soat 21:00 da esa kunlik hisobot. Menyu: /menu\`
    : "Havola eskirgan yoki ishlatib bo'lingan. Sotuvchi kabinetini oching va «Telegramni ulash» tugmasini yana bosing.";
  await tg(env, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML" });
  if (name) await sellerMenu(env, chatId);
}

// The seller's four buttons. They open the cabinet on the site, where the shop signs in.
async function sellerMenu(env, chatId) {
  const site = String(env.SITE_URL || "").replace(/\\/+$/, "");
  if (!site) return;
  const btn = (text, path) => ({ text, url: site + path });
  await tg(env, "sendMessage", {
    chat_id: chatId,
    text: "Sotuvchi menyusi:",
    reply_markup: {
      inline_keyboard: [
        [btn("📦 Buyurtmalar", "/seller"), btn("🏬 Ombor", "/seller/stock")],
        [btn("📊 Sotuvlar", "/seller/report"), btn("➕ Tovar qo'shish", "/seller/products")],
      ],
    },
  });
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
    const text = [\`🛍 Yangi buyurtma #\${r.order_number} — \${esc(r.seller_name)}\`, "", ...lines, "", \`Summa: \${fmt(Number(r.total))} so'm\`];
    if (r.buyer_name) text.push(\`Xaridor: \${esc(r.buyer_name)}\`);
    if (!r.is_own) text.push("Mahsulotni 24 soat ichida Nuqta omboriga olib keling.");
    if (site) text.push(\`Kabinet: \${site}/seller\`);
    const reply_markup = {
      inline_keyboard: [[
        { text: "✅ Omborga olib keldim", callback_data: \`sp:d:\${r.part_id}\` },
        { text: "❌ Mavjud emas", callback_data: \`sp:x:\${r.part_id}\` },
      ]],
    };
    await tg(env, "sendMessage", { chat_id: r.chat_id, text: text.join("\\n"), parse_mode: "HTML", disable_web_page_preview: true, reply_markup }).catch((e) =>
      console.log("seller order message failed", r.part_id, String(e)),
    );
  }
}

async function sellerPartButton(env, cq) {
  const [, a, partId] = cq.data.split(":");
  const by = [cq.from?.first_name, cq.from?.last_name].filter(Boolean).join(" ") || cq.from?.username || "";
  const res = await sb(env).rest("rpc/bot_seller_part_action", {
    method: "POST",
    body: JSON.stringify({ _part: partId, _chat: cq.message?.chat?.id, _action: a === "d" ? "delivered" : "out_of_stock", _by: by }),
  });
  const answer = (text) => tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text }).catch(() => {});
  if (!res?.ok) {
    const STATUS = { handed_over: "allaqachon omborda", rejected: "allaqachon «mavjud emas» deb belgilangan", cancelled: "bekor qilingan" };
    await answer(res?.error === "status" ? \`Buyurtma \${STATUS[res.status] || "allaqachon ko'rib chiqilgan"}\` : "Bu buyurtma topilmadi");
    return;
  }
  const line = res.status === "handed_over" ? "✅ Omborga olib keldim" : "❌ Mavjud emas";
  const time = new Date().toLocaleTimeString("ru-RU", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" });
  await answer(line);
  if (cq.message?.text) {
    await tg(env, "editMessageText", {
      chat_id: cq.message.chat.id,
      message_id: cq.message.message_id,
      text: \`\${esc(cq.message.text)}\\n\\n\${line} — \${esc(by)}, \${time}\`,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }).catch((e) => console.log("seller button edit failed", String(e)));
  }
}

async function sendSellerReports(env) {
  const rows = await sb(env).rest("rpc/bot_take_daily_reports", { method: "POST", body: JSON.stringify({ _hour: 21 }) });
  for (const r of rows || []) {
    const p = r.report || {};
    const text = [
      \`📊 \${esc(r.seller_name)} — kun yakuni \${String(p.day || "").split("-").reverse().join(".")}\`,
      "",
      \`Buyurtmalar: \${p.orders || 0}\${p.cancelled ? \` (bekor qilingan \${p.cancelled})\` : ""}\`,
      \`Sotilgan mahsulotlar: \${p.items || 0}\`,
      \`Tushum: \${fmt(Number(p.revenue || 0))} so'm\`,
      \`Mahsulot ko'rishlari: \${p.views || 0}, obrazlarda ko'rsatilgan: \${p.look_shows || 0}\`,
    ];
    if (p.waiting) text.push(\`Omborga olib kelinishi kutilmoqda: \${p.waiting}\`);
    const low = p.low || [];
    if (low.length) {
      text.push("", "Tugab bormoqda:");
      for (const l of low) text.push(\`• \${esc(l.name)}\${l.option ? \` (\${esc(l.option)})\` : ""}: \${l.quantity} dona\`);
    }
    await tg(env, "sendMessage", { chat_id: r.chat_id, text: text.join("\\n"), parse_mode: "HTML" }).catch((e) =>
      console.log("seller report failed", r.chat_id, String(e)),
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
