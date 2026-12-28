import { describe, expect, it } from "vitest";

import { placeholderRoutes } from "../placeholder-routes.util.js";
import { resolveRoute } from "../resolve-route.util.js";

describe("placeholderRoutes", () => {
  it("serves every value of a placeholder folder or file, and swaps it in", () => {
    const files = [
      "index.html",
      "about/index.html",
      "items/__inlayer__/index.html",
      "docs/__inlayer__.html",
      "assets/__inlayer__.js",
    ];
    const routes = placeholderRoutes(files);
    expect(routes).toEqual([
      {
        page: "/items/__inlayer__",
        regex: "^/items/([^/]+?)(?:/)?$",
        file: "/items/__inlayer__",
        substitute: true,
      },
      {
        page: "/docs/__inlayer__",
        regex: "^/docs/([^/]+?)(?:/)?$",
        file: "/docs/__inlayer__",
        substitute: true,
      },
    ]);
    const table = { version: 1 as const, placeholder: "__inlayer__", csp: "", routes };
    const isFile = (path: string) => files.includes(path.slice(1));
    expect(resolveRoute("/items/123", table, isFile)).toEqual({
      file: "/items/__inlayer__/index.html",
      status: 200,
      value: "123",
    });
    expect(resolveRoute("/docs/a", table, isFile)).toMatchObject({ value: "a" });
    expect(resolveRoute("/items/1/2", table, isFile).status).toBe(404);
  });

  it("puts pages with more placeholders last and doesn't swap their values", () => {
    const routes = placeholderRoutes([
      "a/__inlayer__/b/__inlayer__/index.html",
      "a/__inlayer__.html",
    ]);
    expect(routes.map((route) => [route.file, route.substitute])).toEqual([
      ["/a/__inlayer__", true],
      ["/a/__inlayer__/b/__inlayer__", false],
    ]);
    expect(routes[1]!.regex).toBe("^/a/([^/]+?)/b/[^/]+?(?:/)?$");
  });
});
