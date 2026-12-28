import vue from "@vitejs/plugin-vue";
import { inlayer } from "@inlayer/web/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [vue(), inlayer()] });
