import { describe, expect, it } from "vitest";

import { createRendererRecovery } from "../renderer-recovery.util";

describe("createRendererRecovery", () => {
  it("reloads once, then only reports until a page has loaded", () => {
    const recovery = createRendererRecovery();
    const url = "inlayer://localhost/a";
    expect(recovery.stopped(url)).toEqual({
      reload: true,
      message: `The web view's renderer stopped; reloaded ${url}`,
    });
    expect(recovery.stopped(url)).toEqual({
      reload: false,
      message: `The web view's renderer stopped again while reloading ${url}; not reloaded again`,
    });
    recovery.loaded();
    expect(recovery.stopped(url).reload).toBe(true);
  });
});
