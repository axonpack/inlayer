# Bridge

Calls between the page and the app, following `spec/RPC.md`.

- [x] The page calls methods registered with `handle`; arguments decode with kotlinx.serialization
- [x] The app calls the page with `call` (suspends) and sends any page method without waiting with `send` (a signal, with no id)
- [x] A signal from the page (`$track` on the page side) runs the `track` handler and drops its result; handler names never start with `$`
- [x] Calls and signals to the page wait for the page's `ready`, then go out in order
- [x] Calls time out after 30 seconds by default. A call the page already got fails at once with `TIMEOUT` when the page reloads; a queued call goes to the new page
- [x] When the view leaves the composition, `detach()` fails the calls the page already got (`The view was closed`), and later calls and sends queue for the next view
- [x] `timeouts` sets a timeout per page method; `Duration.ZERO` means none. Adding it changed the `Bridge` constructor's JVM signature, so Java and Kotlin code compiled against 0.4 has to be recompiled (fine before 1.0)
- [x] Only the main frame on the app origin may call; frames inside the page get `FORBIDDEN`
- [x] The page's uncaught errors reach `onWebError`
- [x] Debuggable builds log a hint when a page sends no `ready` within 10 seconds of loading
- [x] A handler's `BridgeException` with its own uppercase code reaches the page with that code; reserved and lowercase codes become `HANDLER_FAILED`
- [x] Protocol 2: a page on another version is reported through `onWebError` once per page load, and its `ready` and replies are still read
- [x] Debug-build warnings from `_inlayer/contract.json` (names only, a port of Flutter's `contract.dart`)

## How it's built

**One `handle` for any number of arguments.** The handler reads arguments with `arg<T>(index)`. Separate overloads for zero, one and two arguments were tried first, but Kotlin can't choose between them for a lambda with no parameters once ktlint removes the `->`.

**No generated bindings.** Kotlin/Native has no reflection, so dispatching from an interface would need KSP. Method names as strings with typed arguments keep the package free of code generation.

**The receiver checks in the spec's order:** version, then frame and origin, then method, then handler. On Android the transport passes each message's sender (`InlayerSender`), and on iOS the script message's frame info gives the same.

**A new document announces itself.** The transport script posts `__inlayer:load` on the bridge's own channel before anything else, and the bridge goes back to queueing when it arrives. Web view callbacks such as `onPageStarted` can't be used for this: some fire for history changes after the page is ready, which would leave calls queued forever. On Android `native/android`'s `InlayerBridge` sends it and calls `onLoad`.

**Use it from the main thread.** The pending calls and the queue aren't locked; Compose callers are on the main thread already.
