import { inlayer } from "@inlayer/web";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

import type { AppBridge } from "./bridge";
import { routeTree } from "./routeTree.gen";

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// One call connects the page. `navigate` lets the app move the page through the router without a reload.
inlayer<AppBridge>({
  web: { cartCount: () => 0 },
  navigate: (path) => router.navigate({ to: path }),
});

createRoot(document.getElementById("app")!).render(<RouterProvider router={router} />);
