import { inlayer } from "@inlayer/web/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Prerenders every page to HTML at build time; the app serves them with no server. /items/__inlayer__
// is the one page inlayer serves for every item id.
export default defineConfig({
  // build/client, a folder the frameworks check looks in.
  build: { outDir: "build" },
  plugins: [
    tanstackStart({
      // `about.html` rather than `about/index.html`, so the /404 route becomes the 404.html inlayer serves.
      prerender: { enabled: true, crawlLinks: true, autoSubfolderIndex: false },
      pages: [{ path: "/items/__inlayer__" }, { path: "/404" }],
    }),
    react(),
    inlayer(),
  ],
});
