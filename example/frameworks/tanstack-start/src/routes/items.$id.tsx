import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/items/$id")({ component: Item });

function Item() {
  const { id } = Route.useParams();
  return <h1>Item {id}</h1>;
}
