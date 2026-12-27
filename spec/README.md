# Spec

What every inlayer host and the web package follow, and the fixtures they all test against. A host for a
new framework starts here.

| File                       | What it covers                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| `ROUTES.md`                | Serving the exported web app: origins, the route table, resolving a path, responses             |
| `RPC.md`                   | The bridge protocol: transport, messages, `$` methods, errors, checks, handshake, contract file |
| `WEB-BUILD.md`             | The web build: the inlayer switch and the `.inlayer.*` file variants                            |
| `fixtures/routes/*.json`   | Resolver cases for the `next`, `spa` and `static` adapters                                      |
| `fixtures/rpc.json`        | Receiver cases for the bridge protocol                                                          |
| `fixtures/rpc-caller.json` | Caller cases for the bridge protocol: the ready queue, replies and timeouts                     |
| `fixtures/responses.json`  | Response cases for the native file servers: status, headers and body                            |

The framework-free native code that implements `ROUTES.md` and the transport in `RPC.md` is in
`native/ios` (a Swift package) and `native/android` (an Android library).

## Who runs which fixture

A port runs a fixture file where it implements that layer. React Native has no column: it serves
from the native cores and runs the receiver and caller from `@inlayer/web/host`, so the other
columns cover it. Flutter serves from the native cores too.

| Fixture                    | `packages/web` | `native/ios` | `native/android` | `packages/flutter` | `packages/kmp` |
| -------------------------- | -------------- | ------------ | ---------------- | ------------------ | -------------- |
| `fixtures/routes/*.json`   | Yes            | Yes          | Yes              |                    | Yes            |
| `fixtures/responses.json`  |                | Yes          | Yes              |                    | Yes            |
| `fixtures/rpc.json`        | Yes            |              |                  | Yes                | Yes            |
| `fixtures/rpc-caller.json` | Yes            |              |                  | Yes                | Yes            |

An empty cell means the port has no such layer. The native cores carry only the transport, so
the receiver and caller fixtures skip them. A host that adds either layer runs its fixture.

## Threat model

The page is trusted only as far as the bundle is. Everything else is treated as untrusted input.

- Trusted means the main frame of a page served from the app origin. The host checks the sender of
  every message, so frames and other origins get `FORBIDDEN`. Nothing besides `@inlayer/web` is
  meant to use the private `window.__inlayerTransport`.
- Pages on other origins never get the bridge. The route rules decide where a navigation that leaves
  the app origin goes: the system browser unless a rule says otherwise. `window.open` and
  `target="_blank"` go through the same rules.
- A dev server (`devServerUrl`) is for debug builds only. Release builds ignore it.
- Handlers validate their arguments like any public API. The bridge checks the message shape and
  the method name, not the values. Keep secrets out of web storage and behind a handler backed by the
  Keychain or Keystore.
- Every HTML response carries a Content Security Policy. Paths with a `..` segment, a NUL or a
  backslash are never served.
- A page that the app trusts can still be wrong. A bug in the page can call any method in `native`,
  so give `native` only what the page needs.
