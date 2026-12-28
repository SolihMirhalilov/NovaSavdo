import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

// The try-on's face finder (MediaPipe) is served from the site itself, not a CDN: the CDN copy was
// refused by the browser, and the site's own copy loads faster. Copied from node_modules at build time.
const MEDIAPIPE_FILES = ["vision_wasm_internal.js", "vision_wasm_internal.wasm"];
function mediapipeFiles(): Plugin {
  const read = (name: string) => readFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${name}`);
  return {
    name: "mediapipe-files",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split("?")[0]?.replace("/mediapipe/", "");
        if (!req.url?.startsWith("/mediapipe/") || !name || !MEDIAPIPE_FILES.includes(name)) return next();
        res.setHeader("content-type", name.endsWith(".wasm") ? "application/wasm" : "text/javascript");
        res.end(read(name));
      });
    },
    generateBundle() {
      if (this.environment?.name !== "client") return;
      for (const name of MEDIAPIPE_FILES) this.emitFile({ type: "asset", fileName: `mediapipe/${name}`, source: read(name) });
    },
  };
}

// Standard Vite config (no Lovable). Builds for Cloudflare Workers by default;
// set NITRO_PRESET=node-server to build a plain Node server instead.
export default defineConfig(({ command }) => ({
  css: { transformer: "lightningcss" },
  resolve: {
    alias: { "@": `${process.cwd()}/src` },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  server: { port: 8080 },
  plugins: [
    mediapipeFiles(),
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
    }),
    ...(command === "build"
      ? [
          nitro({
            preset: process.env["NITRO_PRESET"] || "cloudflare-module",
            cloudflare: { nodeCompat: true, deployConfig: true, wrangler: { name: "novasavdo", ai: { binding: "AI" } } },
          }),
        ]
      : []),
    viteReact(),
  ],
}));
