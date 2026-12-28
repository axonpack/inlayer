import preact from "@preact/preset-vite";
import { inlayer } from "@inlayer/web/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [preact(), inlayer()] });
