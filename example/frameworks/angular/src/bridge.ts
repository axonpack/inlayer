import type { InlayerContract } from "@inlayer/web";

/** What the app and this page call on each other. */
export type AppBridge = InlayerContract<{
  native: { getPlatform(): string };
  web: { cartCount(): number };
}>;
