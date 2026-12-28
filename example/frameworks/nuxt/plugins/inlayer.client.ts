import { inlayer } from "@inlayer/web";
import type { InlayerContract } from "@inlayer/web";

type AppBridge = InlayerContract<{
  native: { getPlatform(): string };
  web: { cartCount(): number };
}>;

// One call connects the page. `navigate` lets the app move the page through Nuxt's router without a reload.
export default defineNuxtPlugin(() => {
  const router = useRouter();
  inlayer<AppBridge>({
    web: { cartCount: () => 0 },
    navigate: (path) => router.push(path),
  });
});
