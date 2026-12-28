import { Link, Links, Meta, Outlet, Scripts } from "react-router";

import { useInlayer } from "./bridge.js";

export function Layout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>inlayer + React Router</title>
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const available = useInlayer();
  return (
    <>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>{" "}
        <Link to="/items/123">Item 123</Link>
      </nav>
      <p>{available ? "Inside an inlayer app" : "In a browser"}</p>
      <Outlet />
    </>
  );
}

export function HydrateFallback() {
  return <p>Loading…</p>;
}
