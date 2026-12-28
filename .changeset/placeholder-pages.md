---
"@inlayer/web": minor
"@inlayer/react-native": minor
---

`inlayer build spa` and `inlayer build static` serve dynamic pages from frameworks without a route manifest.

- A page exported under a `__inlayer__` folder or file name, such as `items/__inlayer__/index.html`, now serves every value of that segment (`/items/123`), and the app writes the value into the HTML in place of `__inlayer__`. Astro's `getStaticPaths` and TanStack Start's prerender `pages` can export such a page
- `example/frameworks` has TanStack Router, TanStack Start, SolidJS, Astro and Angular apps, and the web README says how to set up each
