// Sends buyers the steps of their order in Telegram (nuqta-tg-bot). Vision doc, MVP 1.
// 1. On the site the buyer taps «Получать этапы в Telegram»; the site opens t.me/<bot>?start=order_<code>.
//    The bot links that chat to the order (db function bot_link_order_chat) and answers with the order number.
//    Works from any chat: buyers are not in ALLOWED_CHATS and get nothing else from the bot.
// 2. In the same every-minute scheduled() that sends shops their orders (notify-patch.mjs), the bot takes
//    linked orders whose step moved on (db function bot_take_buyer_steps hands each out once) and messages them.
// Needs db/order-stages.sql and db/buyer-telegram.sql in Supabase, and notify-patch.mjs applied first:
// download the current script, run patchNotify(src) then patchBuyer(src), `node --check`, upload with the same
// bindings. Every anchor must match exactly once, otherwise the patch throws and nothing should be uploaded.

const STEP_TEXT = {
  "-1": "❌ Заказ #{n} отменён. Если это ошибка, напишите нам.",
  1: "✅ Заказ #{n} подтверждён. Выкупаем вещи в Китае.",
  2: "🇨🇳 Заказ #{n} выкуплен в Китае и едет в Ташкент, обычно около недели.",
  3: "📦 Заказ #{n} в карго, скоро будет в Ташкенте.",
  4: "🎉 Заказ #{n} доставлен. Спасибо, что выбрали Nuqta!",
};

const edits = [
  {
    // 1. «/start order_<code>» next to «/start seller_<code>», before the allowed-chats check
    find: `    const startSeller = /^\\/start\\s+seller_`,
    repl: `    const startOrder = /^\\/start\\s+order_([a-f0-9]{16})$/.exec(String(update.message?.text || "").trim());
    if (startOrder) {
      ctx.waitUntil(linkOrderChat(env, startOrder[1], chatId).catch((e) => console.log("order link failed", String(e))));
      return new Response("ok");
    }
    const startSeller = /^\\/start\\s+seller_`,
  },
  {
    // 2. buyers' steps in the same cron run as the shops' orders
    find: `    ctx.waitUntil(sendSellerOrders(env).catch((e) => console.log("seller orders failed", String(e))));\n`,
    repl: `    ctx.waitUntil(sendSellerOrders(env).catch((e) => console.log("seller orders failed", String(e))));
    ctx.waitUntil(sendBuyerSteps(env).catch((e) => console.log("buyer steps failed", String(e))));
`,
  },
  {
    find: `\nexport class ChatDO {`,
    repl: `
// ---------- buyers: order steps ----------
const BUYER_STEP_TEXT = ${JSON.stringify(STEP_TEXT, null, 2)};

async function linkOrderChat(env, code, chatId) {
  const rows = await sb(env).rest("rpc/bot_link_order_chat", {
    method: "POST",
    body: JSON.stringify({ _code: code, _chat: chatId }),
  });
  const r = Array.isArray(rows) ? rows[0] : rows;
  const text = r && r.order_number
    ? \`✅ Готово. Сюда будут приходить этапы заказа #\${r.order_number}: подтверждён, выкуплен в Китае, в карго, доставлен.\`
    : "Ссылка устарела или уже использована. Откройте свой заказ на сайте и нажмите «Получать этапы в Telegram» ещё раз.";
  await tg(env, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML" });
}

async function sendBuyerSteps(env) {
  const rows = await sb(env).rest("rpc/bot_take_buyer_steps", {
    method: "POST",
    body: JSON.stringify({ _limit: 50 }),
  });
  const site = String(env.SITE_URL || "").replace(/\\/+$/, "");
  for (const r of rows || []) {
    const tpl = BUYER_STEP_TEXT[String(r.step)];
    if (!tpl) continue;
    const text = [tpl.replace("{n}", String(r.order_number))];
    if (site) text.push(\`Мои заказы: \${site}/account\`);
    await tg(env, "sendMessage", { chat_id: r.chat_id, text: text.join("\\n"), parse_mode: "HTML", disable_web_page_preview: true }).catch((e) =>
      console.log("buyer step message failed", r.order_id, String(e)),
    );
  }
}

export class ChatDO {`,
  },
];

export function patchBuyer(src) {
  if (src.includes("async function sendBuyerSteps(")) throw new Error("already patched");
  if (!src.includes("async function sendSellerOrders(")) throw new Error("apply notify-patch.mjs (patchNotify) first");
  let out = src;
  for (const e of edits) {
    const n = out.split(e.find).length - 1;
    if (n !== 1) throw new Error(`patch anchor found ${n} times: ${e.find.slice(0, 40)}`);
    out = out.replace(e.find, () => e.repl);
  }
  return out;
}
