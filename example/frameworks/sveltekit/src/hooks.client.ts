import { goto } from "$app/navigation";
import { inlayer } from "@inlayer/web";
import type { InlayerContract } from "@inlayer/web";

type AppBridge = InlayerContract<{
  native: { getPlatform(): string };
  web: { cartCount(): number };
}>;

// One call connects the page. `navigate` lets the app move the page through SvelteKit's router without a reload.
inlayer<AppBridge>({
  web: { cartCount: () => 0 },
  navigate: (path) => goto(path),
});
