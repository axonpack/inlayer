import { describe, expect, it } from "vitest";

import { decideNavigation } from "../navigation-decision.util";

const origin = "inlayer://localhost";
const routes = [
  { match: /^\/scan/, target: "native" as const },
  { match: /^\/help/, target: "external" as const },
];

describe("decideNavigation", () => {
  it("loads a page of the app", () => {
    expect(decideNavigation({ url: `${origin}/items/1` }, origin, routes)).toEqual({ load: true });
  });

  it("hands a native rule's path to the app and doesn't load it", () => {
    expect(decideNavigation({ url: `${origin}/scan/qr` }, origin, routes)).toEqual({
      load: false,
      native: "/scan/qr",
    });
  });

  it("opens an external rule's full URL in the browser", () => {
    expect(decideNavigation({ url: `${origin}/help` }, origin, routes)).toEqual({
      load: false,
      external: `${origin}/help`,
    });
    expect(decideNavigation({ url: "https://example.com/" }, origin)).toEqual({
      load: false,
      external: "https://example.com/",
    });
  });

  it("lets a frame inside the page load whatever its URL", () => {
    const request = { url: "https://ads.example.com/", isTopFrame: false };
    expect(decideNavigation(request, origin, routes)).toEqual({ load: true });
  });
});
