import { PLACEHOLDER } from "../consts/route.const.js";
import type { RouteEntry } from "../types/route.type.js";

/**
 * Routes for pages exported under a placeholder segment, such as `items/__inlayer__/index.html` or
 * `items/__inlayer__.html`, for builds without a route manifest (`spa`, `static`). Each one serves
 * every value of that segment, and swaps the value in when it has a single placeholder.
 */
export function placeholderRoutes(files: string[]): RouteEntry[] {
  const pages = new Set<string>();
  for (const file of files) {
    const path = `/${file.replaceAll("\\", "/")}`.replace(/(\/index)?\.html$/, "");
    if (path !== `/${file}` && path.split("/").includes(PLACEHOLDER)) pages.add(path);
  }
  return [...pages]
    .map((page) => {
      const count = page.split("/").filter((segment) => segment === PLACEHOLDER).length;
      // One capture group, as the resolver reads only the first; later placeholders match without it.
      let captured = false;
      const pattern = page
        .split("/")
        .map((segment) => {
          if (segment !== PLACEHOLDER) return segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          if (captured) return "[^/]+?";
          captured = true;
          return "([^/]+?)";
        })
        .join("/");
      return { page, regex: `^${pattern}(?:/)?$`, file: page, substitute: count === 1, count };
    })
    .sort((a, b) => a.count - b.count)
    .map(({ count: _, ...route }) => route);
}
