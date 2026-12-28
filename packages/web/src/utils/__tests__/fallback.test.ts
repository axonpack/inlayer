import { describe, expect, it } from "vitest";

import { resolveFallback } from "../fallback.util.js";

const files = new Set(["/index.html", "/200.html"]);
const isFile = (path: string) => files.has(path);

describe("resolveFallback", () => {
  it("keeps the defaults without the flag", () => {
    expect(resolveFallback("spa", undefined, isFile)).toEqual({ fallback: "/index.html" });
    expect(resolveFallback("static", undefined, isFile)).toEqual({ fallback: undefined });
  });

  it("uses a fallback file for spa and static builds", () => {
    expect(resolveFallback("spa", "/200.html", isFile)).toEqual({ fallback: "/200.html" });
    expect(resolveFallback("static", "/200.html", isFile)).toEqual({ fallback: "/200.html" });
  });

  it("rejects a missing file, a relative path, a parent path and the next adapter", () => {
    expect(resolveFallback("static", "/missing.html", isFile).error).toMatch(/isn't in the export/);
    expect(resolveFallback("static", "200.html", isFile).error).toMatch(/must be a path/);
    expect(resolveFallback("static", "/../x.html", isFile).error).toMatch(/must be a path/);
    expect(resolveFallback("next", "/200.html", isFile).error).toMatch(/spa and static/);
  });
});
