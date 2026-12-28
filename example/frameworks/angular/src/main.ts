import { provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideRouter, Router } from "@angular/router";
import { inlayer } from "@inlayer/web";

import { AppComponent } from "./app/app.component";
import { routes } from "./app/routes";
import type { AppBridge } from "./bridge";

const app = await bootstrapApplication(AppComponent, {
  providers: [provideZonelessChangeDetection(), provideRouter(routes)],
});

// One call connects the page. `navigate` lets the app move the page through the router without a reload.
const router = app.injector.get(Router);
inlayer<AppBridge>({
  web: { cartCount: () => 0 },
  navigate: (path) => void router.navigateByUrl(path),
});
