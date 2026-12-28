import { inlayer } from "@inlayer/web";
import { A, Route, Router, useNavigate } from "@solidjs/router";
import type { ParentProps } from "solid-js";
import { render } from "solid-js/web";

import type { AppBridge } from "./bridge";
import { About } from "./pages/about";
import { Home } from "./pages/home";
import { Item } from "./pages/item";
import { NotFound } from "./pages/not-found";

function Layout(props: ParentProps) {
  // One call connects the page. `navigate` lets the app move the page through the router without a reload.
  const navigate = useNavigate();
  inlayer<AppBridge>({ web: { cartCount: () => 0 }, navigate: (path) => navigate(path) });
  return (
    <>
      <nav>
        <A href="/">Home</A> <A href="/about">About</A> <A href="/items/123">Item 123</A>
      </nav>
      {props.children}
    </>
  );
}

render(
  () => (
    <Router root={Layout}>
      <Route path="/" component={Home} />
      <Route path="/about" component={About} />
      <Route path="/items/:id" component={Item} />
      <Route path="*" component={NotFound} />
    </Router>
  ),
  document.getElementById("app")!,
);
