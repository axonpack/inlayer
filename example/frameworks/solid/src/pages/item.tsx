import { useParams } from "@solidjs/router";

export function Item() {
  const params = useParams();
  return <h1>Item {params.id}</h1>;
}
