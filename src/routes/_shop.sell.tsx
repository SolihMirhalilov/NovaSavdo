import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * The old application page. Everything for sellers now lives on /sellers, where a shop opens
 * right away; old links (Instagram bio, Telegram posts) land on its "open a shop" block.
 */
export const Route = createFileRoute("/_shop/sell")({
  beforeLoad: () => {
    throw redirect({ to: "/sellers", hash: "open", statusCode: 301 });
  },
});
