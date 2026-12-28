import { inlayer } from "@inlayer/web";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Link, Outlet, RouterProvider, useParams } from "react-router";

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <h1>Home</h1> },
      { path: "/about", element: <h1>About</h1> },
      { path: "/items/:id", element: <Item /> },
      { path: "*", element: <h1>Not found</h1> },
    ],
  },
]);

/** @type {import("@inlayer/web").WebBridge<import("../../contract").FrameworkBridge>} */
const bridge = inlayer({
  web: { ping: () => "pong from React" },
  // The router moves the page, so the app's navigate(path) doesn't reload it.
  navigate: (path) => router.navigate(path),
});

function Layout() {
  return (
    <>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>{" "}
        <Link to="/items/123">Item 123</Link>
      </nav>
      <p>{bridge.available ? "Inside an inlayer app" : "In a browser"}</p>
      <Outlet />
    </>
  );
}

function Item() {
  return <h1>Item {useParams().id}</h1>;
}

createRoot(document.getElementById("app")).render(<RouterProvider router={router} />);
