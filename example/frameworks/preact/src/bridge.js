import { inlayer } from "@inlayer/web";

/** @type {import("@inlayer/web").WebBridge<import("../../contract").FrameworkBridge>} */
export const bridge = inlayer({
  web: { ping: () => "pong from Preact" },
  // preact-iso follows history changes, so the app's navigate(path) moves the page without a reload.
  navigate: (path) => {
    history.pushState(null, "", path);
    dispatchEvent(new PopStateEvent("popstate"));
  },
});
