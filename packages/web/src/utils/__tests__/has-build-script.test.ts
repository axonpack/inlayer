import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { hasBuildScript } from "../has-build-script.util.js";

const dir = (pkg?: object) => {
  const path = mkdtempSync(join(tmpdir(), "inlayer-"));
  if (pkg) writeFileSync(join(path, "package.json"), JSON.stringify(pkg));
  return path;
};

describe("hasBuildScript", () => {
  it("is true only for a package.json with a build script", () => {
    expect(hasBuildScript(dir({ scripts: { build: "vite build" } }))).toBe(true);
    expect(hasBuildScript(dir({ scripts: { dev: "vite" } }))).toBe(false);
    expect(hasBuildScript(dir({}))).toBe(false);
    expect(hasBuildScript(dir())).toBe(false);
  });
});
