---
"@inlayer/web": minor
"@inlayer/react-native": minor
---

Signals no longer carry `$` on the wire, and contract methods can return plain values.

- A message with no `id` is a signal. Method names in messages, handlers and `contract.json` are always plain; `$name` only exists on the caller's side (`bridge.native.$track("open")` sends `track`)
- Contract methods declare the value they return: `getUser(id: string): User` or `track(event: string): void`. A promise return still works, handlers may return either, and callers always get a promise
- `available` is no longer exported from `@inlayer/web`. Use `bridge.available`
- Breaking: a page built with an older `@inlayer/web` can't signal a host on this version, and the other way round. Upgrade the page's `@inlayer/web` and the host together to 0.3.0 (`@inlayer/react-native`, `inlayer` on pub and `dev.axonpack:inlayer` are all 0.3.0)
