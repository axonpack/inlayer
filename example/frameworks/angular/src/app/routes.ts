import type { Routes } from "@angular/router";

import { AboutComponent } from "./pages/about.component";
import { HomeComponent } from "./pages/home.component";
import { ItemComponent } from "./pages/item.component";
import { NotFoundComponent } from "./pages/not-found.component";

export const routes: Routes = [
  { path: "", component: HomeComponent },
  { path: "about", component: AboutComponent },
  { path: "items/:id", component: ItemComponent },
  { path: "**", component: NotFoundComponent },
];
