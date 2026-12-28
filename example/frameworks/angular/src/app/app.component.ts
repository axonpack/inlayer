import { Component } from "@angular/core";
import { RouterLink, RouterOutlet } from "@angular/router";

@Component({
  selector: "app-root",
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav>
      <a routerLink="/">Home</a> <a routerLink="/about">About</a>
      <a routerLink="/items/123">Item 123</a>
    </nav>
    <router-outlet />
  `,
})
export class AppComponent {}
