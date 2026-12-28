import { defineConfig } from "astro/config";

// Static output: every page is an HTML file, which is what inlayer serves.
export default defineConfig({ output: "static" });
