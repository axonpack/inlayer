import { useParams } from "react-router";

export default function Item() {
  return <h1>Item {useParams().id}</h1>;
}
