import { PROTOCOL } from "../consts/protocol.const.js";

/** What a host logs in debug builds when a page loaded and never called `inlayer()` (`spec/RPC.md`). */
export const NO_READY_MESSAGE =
  "inlayer: the page loaded 10 seconds ago and never called inlayer(), so calls to it wait. Call inlayer() in code that every page loads, such as the root layout.";

/** What each side reports once when the other speaks another protocol version (`spec/RPC.md`, "Versions"). */
export function mismatchMessage(other: "page" | "app", version: number) {
  const self = other === "page" ? "app" : "page";
  return `Protocol mismatch: the ${other} speaks ${version} and the ${self} speaks ${PROTOCOL}. Use the same inlayer version for @inlayer/web and the app's inlayer package.`;
}
