import { index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.jsx"),
  route("about", "routes/about.jsx"),
  route("items/:id", "routes/item.jsx"),
  route("*", "routes/not-found.jsx"),
];
