import { inlayer } from "@inlayer/web";
import { createApp } from "vue";

import App from "./App.vue";
import type { AppBridge } from "./bridge";
import { router } from "./router";

// One call connects the page. `navigate` lets the app move the page through vue-router without a reload.
inlayer<AppBridge>({
  web: { cartCount: () => 0 },
  navigate: (path) => router.push(path),
});

createApp(App).use(router).mount("#app");
