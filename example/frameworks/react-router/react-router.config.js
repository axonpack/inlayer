// Framework mode with no server: the listed paths are prerendered to HTML at build time, and every
// other path (such as /items/123) gets __spa-fallback.html, which renders the route in the browser.
export default {
  ssr: false,
  prerender: ["/", "/about"],
};
