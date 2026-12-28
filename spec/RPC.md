# Bridge protocol

How a page running in the app calls the host (the native app around it), and how the host calls the
page. Every host (React Native, Flutter, Kotlin Multiplatform) and the web package `@inlayer/web`
follow this file. Those that implement a receiver or a caller run `fixtures/rpc.json` and
`fixtures/rpc-caller.json` (`spec/README.md` lists who runs which).

Protocol version: `2`.

## Transport (internal)

Web code never touches the transport. It imports `@inlayer/web`, which is the only user of the names
below. They are internal and may change with the protocol version.

Every message is a JSON text sent as a string. Nothing is evaluated: no `eval`, no functions, no
code in a message.

- **Page to host.** Before any page script runs, the host puts a non-enumerable, frozen
  `window.__inlayerTransport` into the main frame, for the app origin only:

  ```ts
  interface InlayerTransport {
    postMessage(text: string): void;
  }
  ```

  `@inlayer/web` sends with `__inlayerTransport.postMessage(JSON.stringify(message))`. When it's missing,
  the page isn't running inside an app, `bridge.available` is false, and calls fail with `UNAVAILABLE`. On
  Android the object comes from the system web view's message listener, so it may be enumerable.

- **Host to page.** The host runs this in the main frame, and only while the main frame's URL has the
  app origin:

  ```js
  window.dispatchEvent(new MessageEvent("__inlayer", { data: text }));
  ```

  `@inlayer/web` listens for the `__inlayer` event on `window` and reads `event.data`.

App origins: `inlayer://localhost` on iOS and `https://inlayer.localhost` on Android. A debug build that
loads a dev server uses the dev server's origin instead.

## Messages

| Kind   | Shape                                                                          | Sent by         |
| ------ | ------------------------------------------------------------------------------ | --------------- |
| Call   | `{ "v": 2, "id": "7", "method": "getUser", "args": ["1"] }`                    | either side     |
| Signal | `{ "v": 2, "method": "track", "args": [{ "name": "open" }] }`                  | either side     |
| Result | `{ "v": 2, "id": "7", "ok": true, "value": { "name": "Ada" } }`                | the side called |
| Error  | `{ "v": 2, "id": "7", "ok": false, "error": { "code": "…", "message": "…" } }` | the side called |
| Ready  | `{ "v": 2, "ready": true }`                                                    | page            |

- `v` is the protocol version. `id` is a string the caller picks, unique among its open calls.
- `args` is a JSON array. A missing `args` means `[]`. A `value` of `undefined` is left out.
- A message that isn't a JSON object, or has no number `v`, or a `method` that isn't a string, or
  `args` that isn't an array, is ignored without a reply.

## Versions

- Version 2 has the same messages as inlayer 0.3.0, which still sent `v` 1. A later change that an
  older peer would misread raises `v`.
- From an allowed sender, `ready` and replies (`ok`) are read whatever their `v`. So a queued call
  still reaches an older page and comes back as `VERSION` instead of timing out.
- A call with another `v` gets a `VERSION` reply. A signal with another `v` is dropped.
- The first message from an allowed sender with another `v` is reported, once per document. The
  host reports it through its web-error callback (`onWebError` in React Native and Flutter,
  `bridge.onWebError` in KMP) with the message `Protocol mismatch: the page speaks <n> and the app
  speaks 2. Use the same inlayer version for @inlayer/web and the app's inlayer package.` The page
  calls `console.error` once per load with the same text the other way round (`the app speaks <n>
  and the page speaks 2`), since an older host can't read what the page sends.
- Known limit: the 0.3.0 Flutter and KMP hosts ignore a `ready` with `v` 2, so their calls to a
  newer page time out. The page's calls to them still get `VERSION`.

## Calls and signals

A message with a string `id` is a call: it always gets exactly one result or error. A message with no
`id` is a signal: the receiver runs the handler, drops its result and never answers, even when the
handler fails or the method is unknown.

Callers pick the kind by name. `getUser(...)` makes a call and waits. `$getUser(...)` sends the same
method as a signal and returns at once. The `$` only exists on the caller's side: messages,
handlers and contracts always use the plain name.

Method names match `^[A-Za-z_][A-Za-z0-9_]*$`. Names starting with `inlayer:` are reserved for the
protocol and always sent as signals:

| Method             | Direction   | Args                    | Meaning                                                                                                                              |
| ------------------ | ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `inlayer:navigate` | host → page | `[path]`                | Client-side navigation to `path`. The page ignores a `path` that doesn't start with one `/` (`//host` and `/\host` leave the origin) |
| `inlayer:error`    | page → host | `[{ message, stack? }]` | An uncaught error or rejection in the page                                                                                           |

## Errors

| Code             | Raised by | When                                                                                                              |
| ---------------- | --------- | ----------------------------------------------------------------------------------------------------------------- |
| `UNKNOWN_METHOD` | receiver  | No handler for the method. Only own handler names count, so `toString`, `constructor` and `__proto__` are unknown |
| `FORBIDDEN`      | host      | The call came from another origin or from a frame inside the page                                                 |
| `HANDLER_FAILED` | receiver  | The handler threw or rejected without an app code (see below). `message` is the error's message                   |
| `VERSION`        | receiver  | `v` isn't a version the receiver speaks (see "Versions")                                                          |
| `TIMEOUT`        | caller    | No answer in time (30 seconds by default, see "Timeouts"). The call is dropped                                    |
| `UNAVAILABLE`    | caller    | The page called the host outside an app (no `__inlayerTransport`). The call fails at once                         |

A handler can fail a call with its own code: when the thrown error has a string `code` that matches
`^[A-Z][A-Z0-9_]*$` and isn't one of the codes above, the reply carries that code and the error's
message, for example `{ "code": "OUT_OF_STOCK", "message": "Sold out" }`. Any other code, a reserved
one or a lowercase one included, becomes `HANDLER_FAILED`. There is no extra data field. The error
with a code is `InlayerError` in `@inlayer/web` (any thrown object with a string `code` counts),
`InlayerBridgeError` in Flutter and `BridgeException` in KMP.

The receiver checks in this order: version, origin and frame, method, handler. A failed check on a
call with an `id` gets an error reply. A failed check on a signal is dropped.

### Timeouts

Each caller has a default timeout (30 seconds) and a `timeouts` map from method name to
milliseconds (a `Duration` in Flutter and KMP) that overrides it for that method. `0` means the call
waits for its answer however long it takes; it still fails with `TIMEOUT` when the page reloads.
Signals never time out.

## Origin and frame checks

The host accepts a message only when it comes from the main frame and the sender's origin is the app
origin. That covers `ready`, replies and the load marker too: a frame inside the page can't open the
queue, answer the host's calls or reset the bridge. A transport that can't tell frames apart reports
every message as coming from a frame. Hosts whose transport already limits `__inlayerTransport` to the main frame and the app origin still
check both on every message. The page accepts messages only through the `__inlayer` event on `window`.

## Handshake and queue

- The page sends `ready` once its bridge is installed, on every page load.
- The host holds every call and signal for the page in a queue until `ready` arrives, then sends them
  in order. Calls from the host keep their timeout while they wait.
- When the main frame starts loading a new document (a reload, or a navigation that isn't a
  same-document history change), the host marks the page not ready again. Calls already sent to the
  old document fail at once with `TIMEOUT` and the message `The page reloaded`. Calls still in the
  queue stay there and go to the new document.
- The host learns about a new document from the load marker: the transport's document-start script
  posts the plain text `__inlayer:load` (not JSON) in the main frame, on the same channel and before
  any page script runs, so it always arrives before that document's `ready`. The native core's
  `InlayerBridge` turns it into an `onLoad` callback. Hosts reset on the marker, never on a web view's
  page-started callback. Those reach the host on another path than the page's messages, so they can
  arrive after `ready` (Android's `doUpdateVisitedHistory` also fires on every history change), and a
  reset after `ready` leaves the queue closed for good.
- The page never waits for the host: `__inlayerTransport` exists before page scripts run.
- In debug builds, a host that gets no `ready` within 10 seconds of a load marker logs `inlayer: the
  page loaded 10 seconds ago and never called inlayer(), so calls to it wait. Call inlayer() in code
  that every page loads, such as the root layout.` Release builds log nothing.
- When the host's view goes away (it's unmounted or disposed), the host marks the page not ready.
  Calls already sent fail at once with `TIMEOUT` and the message `The view was closed`. Calls and
  signals still in the queue stay there for the next view that uses the same bridge, and the no-ready
  timer stops. A host whose bridge lives and dies with its view (Flutter) fails every open call
  instead.

## Contract file

`inlayer build` writes `_inlayer/contract.json` next to `_inlayer/routes.json` when the app has a contract:

```json
{ "version": 1, "native": ["getUser", "track"], "web": ["cartCount", "refresh"] }
```

`native` lists the methods the host implements and `web` the ones the page implements. The check is
optional and debug-only, and compares names, not types. Flutter and KMP run it: in debug builds they compare
their handlers with the list and warn about missing and extra names. Release builds don't read the
file. `@inlayer/web` and React Native don't run it, because the TypeScript contract already makes a
missing or extra handler a type error. A host without the check ignores the file.

## Fixtures

`fixtures/rpc.json` runs a receiver with four handlers and checks its reply to each message:

- `echo(x)` returns `x`
- `fail()` throws an error with the message `boom`
- `failWith(code)` throws an error with the code `code` and the message `boom`
- `log(...args)` records its arguments

Signals (messages with no `id`) run the same handlers and never get a reply. Each case gives the sender (`origin`, `mainFrame`), the message text, the expected reply (or `null`
for none), the expected handler calls, and `report`, the number of version mismatch reports (0
when left out). A reply's `error` is compared by `code`, and by `message` too
when the case gives one. The receiver's app origin is the fixture's
`origin`.

`fixtures/rpc-caller.json` runs a caller through a list of steps and checks what it sent and how each
call settled. Every host runs every case. The page runs only the cases without `"host": true`. The
loader sets the caller's timeout to the fixture's `timeoutMs`, its `timeouts` map to the fixture's
`timeouts`, and a host's app origin to `origin`.

| Step                        | What the loader does                                                           |
| --------------------------- | ------------------------------------------------------------------------------ |
| `{ "call", "args" }`        | Calls the method and records how the call settles                              |
| `{ "signal", "args" }`      | Sends the method as a signal                                                   |
| `{ "receive": text }`       | Hands the text to the caller as a message from the page's main frame           |
| `{ "reply": n, "message" }` | Receives `message` with `id` set to the id of the `n`th call (counting from 0) |
| `{ "advance": ms }`         | Moves the clock forward                                                        |
| `{ "load": true }`          | Host only: the main frame started a new document (the load marker)             |
| `{ "detach": true }`        | Host only: the view went away                                                  |

`sent` lists the messages the caller sent, in order. The loader picks no id format: it replaces each
`id` with `#n`, where `n` counts the distinct ids in the order they were first sent. `settled` has
one entry per call, in call order: `null` while the call is open, `{ "value": … }` when it resolved
(a missing `value` is `null`), and `{ "code": … }` when it failed. `report` is the number of
version mismatch reports (0 when left out).
