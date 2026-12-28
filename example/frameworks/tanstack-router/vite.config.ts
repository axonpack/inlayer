import { inlayer } from "@inlayer/web/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The router plugin comes first, so it writes src/routeTree.gen.ts before React compiles.
export default defineConfig({ plugins: [tanstackRouter({ target: "react" }), react(), inlayer()] });
