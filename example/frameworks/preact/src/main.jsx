import { render } from "preact";
import { LocationProvider, Route, Router, useRoute } from "preact-iso";

import { bridge } from "./bridge.js";

function Item() {
  return <h1>Item {useRoute().params.id}</h1>;
}

function App() {
  return (
    <LocationProvider>
      <nav>
        <a href="/">Home</a> <a href="/about">About</a> <a href="/items/123">Item 123</a>
      </nav>
      <p>{bridge.available ? "Inside an inlayer app" : "In a browser"}</p>
      <Router>
        <Route path="/" component={() => <h1>Home</h1>} />
        <Route path="/about" component={() => <h1>About</h1>} />
        <Route path="/items/:id" component={Item} />
        <Route default component={() => <h1>Not found</h1>} />
      </Router>
    </LocationProvider>
  );
}

render(<App />, document.getElementById("app"));
