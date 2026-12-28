// A single-page build: `nuxt generate` writes `.output/public` with one shell page, and the
// `spa` adapter of `inlayer build` serves it for every path the router owns.
export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: "2025-01-01",
});
