import adapter from "@sveltejs/adapter-static";

export default {
  kit: {
    // `/` and `/about` are prerendered. `200.html` is the shell every other path boots from
    // (`/items/123`, unknown paths); `inlayer build static --fallback /200.html` serves it for them.
    adapter: adapter({ fallback: "200.html" }),
  },
};
