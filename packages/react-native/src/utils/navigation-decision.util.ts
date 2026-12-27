import type { RouteRule } from "../types/inlayer-view.type";
import { routeTarget } from "./route-target.util";

/** What the view does with a navigation: load it here, or hand it to the app or the browser. */
export type NavigationDecision = { load: boolean; native?: string; external?: string };

/** Frames inside the page (embeds, ads) load on their own terms; the main frame goes through the rules. */
export function decideNavigation(
  request: { url: string; isTopFrame?: boolean },
  origin: string,
  routes?: RouteRule[],
): NavigationDecision {
  if (request.isTopFrame === false) return { load: true };
  const { target, path } = routeTarget(request.url, origin, routes);
  if (target === "native") return { load: false, native: path };
  if (target === "external") return { load: false, external: request.url };
  return { load: true };
}
