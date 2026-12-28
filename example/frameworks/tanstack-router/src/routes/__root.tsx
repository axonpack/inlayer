import { createRootRoute, Link, Outlet } from "@tanstack/react-router";

export const Route = createRootRoute({
  component: () => (
    <>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>{" "}
        <Link to="/items/$id" params={{ id: "123" }}>
          Item 123
        </Link>
      </nav>
      <Outlet />
    </>
  ),
  notFoundComponent: () => <h1>Not found</h1>,
});
