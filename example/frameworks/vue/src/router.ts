import { createRouter, createWebHistory } from "vue-router";

import About from "./pages/About.vue";
import Home from "./pages/Home.vue";
import Item from "./pages/Item.vue";
import NotFound from "./pages/NotFound.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Home },
    { path: "/about", component: About },
    { path: "/items/:id", component: Item },
    { path: "/:rest(.*)*", component: NotFound },
  ],
});
