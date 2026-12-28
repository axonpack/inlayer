import { inlayer } from "@inlayer/web/vite";
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

export default defineConfig({ plugins: [solid(), inlayer()] });
