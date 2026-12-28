import { inlayer } from "@inlayer/web/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Prerenders every page to HTML at build time; the app serves them with no server. /items/__inlayer__
// is the one page inlayer serves for every item id.
export default defineConfig({
  plugins: [
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true },
      pages: [{ path: "/items/__inlayer__" }],
    }),
    react(),
    inlayer(),
  ],
});
