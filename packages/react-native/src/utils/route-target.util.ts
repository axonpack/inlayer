import type { RouteRule, RouteTarget } from "../types/inlayer-view.type";

/** Decides where a URL goes: the first matching rule, else `web` on the app's origin, else `external`. */
export function routeTarget(
  url: string,
  origin: string,
  rules: RouteRule[] = [],
): { target: RouteTarget; path: string } {
  if (/^(about|data|blob):/.test(url)) return { target: "web", path: url };
  const own = url === origin || url.startsWith(`${origin}/`);
  const path = own ? url.slice(origin.length) || "/" : url;
  // `search` ignores `lastIndex`, so a rule with the `g` or `y` flag matches every time.
  const rule = rules.find((r) => path.search(r.match) !== -1);
  return { target: rule?.target ?? (own ? "web" : "external"), path };
}
