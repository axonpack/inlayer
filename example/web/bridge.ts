import type { InlayerContract } from "@inlayer/web";

/** What the app and this site call on each other. The React Native, Flutter and KMP examples share it. */
export type AppBridge = InlayerContract<{
  native: {
    getPlatform(): string;
    confirm(question: string): boolean;
    track(event: string): void;
  };
  web: {
    cartCount(): number;
    showBanner(text: string): void;
  };
}>;
