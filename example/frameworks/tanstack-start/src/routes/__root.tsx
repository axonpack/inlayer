import { inlayer } from "@inlayer/web";
import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import { useEffect } from "react";
import type { ReactNode } from "react";

import type { AppBridge } from "../bridge";

export const Route = createRootRoute({
  head: () => ({ meta: [{ charSet: "utf-8" }, { title: "inlayer + TanStack Start" }] }),
  shellComponent: Document,
  component: Layout,
  notFoundComponent: () => <h1>Not found</h1>,
});

function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function Layout() {
  const router = useRouter();
  // One call connects the page, in the browser only. `navigate` moves it through the router without a reload.
  useEffect(() => {
    inlayer<AppBridge>({
      web: { cartCount: () => 0 },
      navigate: (path) => router.navigate({ to: path }),
    });
  }, [router]);
  return (
    <>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>{" "}
        <Link to="/items/$id" params={{ id: "123" }}>
          Item 123
        </Link>
      </nav>
      <Outlet />
    </>
  );
}
