// Adds a shop choice (XWAY / EMERALDS) to the nuqta-tg-bot product card.
// The bot's source lives only in Cloudflare (worker nuqta-tg-bot). At deploy time:
// download the current script, run patchSellers(src), upload the result with the same bindings.
// Every replacement must match exactly once, otherwise the patch throws and nothing is uploaded.
export const SELLERS = ["xway", "emeralds"];

const edits = [
  {
    // 1. button on the product card, above «На сайт»
    find: `  rows.push(\n    item.status === "published"`,
    repl: `  rows.push([{ text: \`🏪 Магазин: \${(item.seller || "xway").toUpperCase()}\`, callback_data: \`sel:\${k}\` }]);\n  rows.push(\n    item.status === "published"`,
  },
  {
    // 2. the button toggles the shop
    find: `      case "gen": {`,
    repl: `      case "sel": {\n        const all = ["xway", "emeralds"];\n        item.seller = all[(all.indexOf(item.seller || "xway") + 1) % all.length];\n        item.sellerManual = true;\n        await this.saveItem(item);\n        await this.refreshKeyboard(item);\n        await answer(\`Магазин: \${item.seller.toUpperCase()}\`);\n        return;\n      }\n      case "gen": {`,
  },
  {
    // 3. publish: new products get the chosen shop; an existing product changes shop only
    //    when the button was pressed, so a move made in the admin is not undone by an update
    find: `      let productId, slug;\n      if (existing?.length) {`,
    repl: `      if (!existing?.length || item.sellerManual) {\n        const sel = await db.rest(\`sellers?slug=eq.\${encodeURIComponent(item.seller || "xway")}&select=id\`);\n        if (sel?.[0]?.id) fields.seller_id = sel[0].id;\n      }\n      let productId, slug;\n      if (existing?.length) {`,
  },
];

export function patchSellers(src) {
  if (src.includes('callback_data: `sel:')) throw new Error("already patched");
  let out = src;
  for (const e of edits) {
    const n = out.split(e.find).length - 1;
    if (n !== 1) throw new Error(`patch anchor found ${n} times: ${e.find.slice(0, 40)}`);
    out = out.replace(e.find, () => e.repl);
  }
  return out;
}
