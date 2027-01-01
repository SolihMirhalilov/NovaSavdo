import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches the Outfit Builder page", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/create-your-look");

    expect(matches.at(-1)?.routeId).toBe("/_shop/create-your-look");
  });

  it("matches the sign-in and privacy pages", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/login").at(-1)?.routeId).toBe("/_shop/login");
    expect(router.matchRoutes("/privacy").at(-1)?.routeId).toBe("/_shop/privacy");
  });

  it("keeps the old seller application link and its admin list", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/sell").at(-1)?.routeId).toBe("/_shop/sell");
    expect(router.matchRoutes("/admin/seller-applications").at(-1)?.routeId).toBe("/admin/seller-applications");
  });
});
