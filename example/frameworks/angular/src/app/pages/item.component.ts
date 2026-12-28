import { Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute } from "@angular/router";
import { map } from "rxjs";

@Component({ template: "<h1>Item {{ id() }}</h1>" })
export class ItemComponent {
  readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((params) => params.get("id"))));
}
