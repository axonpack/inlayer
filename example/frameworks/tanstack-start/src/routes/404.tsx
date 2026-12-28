import { createFileRoute } from "@tanstack/react-router";

// Prerendered to 404.html, which the app serves for a path nothing else matches.
export const Route = createFileRoute("/404")({ component: () => <h1>Not found</h1> });
