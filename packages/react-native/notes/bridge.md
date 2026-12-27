# Bridge

Calls between the page and the app, over the protocol in `spec/RPC.md`.

- [x] One contract type gives both sides their types; `createBridge<C>` checks the app's handlers
- [x] The app calls the page through `bridge.web`; calls made before the page is ready wait for it
- [x] Every method has a `$` twin that sends without waiting, in both directions; handlers use plain names
- [x] Only own keys of `native` can be called
- [x] Only the main frame on the app's origin can call; anything else gets `FORBIDDEN`
- [x] Every message carries a protocol version; a mismatch gets `VERSION`
- [x] An unmounted view fails the calls its page already got (`The view was closed`); later calls queue for the next view that uses the bridge
- [x] Calls time out after 30 seconds by default; `timeouts` sets one per method, and `0` means none
- [x] The page's uncaught errors and rejections reach `onWebError`
- [x] Debug builds warn when a page sends no `ready` within 10 seconds of loading
- [x] The page ignores an `inlayer:navigate` path that would leave the origin (`//host`, `/\host`)
- [x] A handler's error with its own uppercase `code` reaches the caller with that code; reserved and lowercase codes become `HANDLER_FAILED`
- [x] Messages are JSON; nothing is evaluated as code
- [x] The app's `injectedJavaScriptBeforeContentLoaded` runs after the bridge script, and messages that aren't the bridge's reach the app's `onMessage`

## Won't do

- **A debug check against `_inlayer/contract.json`.** Flutter and KMP run one, but here the
  TypeScript contract already makes a missing or extra handler a type error.
- **Generated bindings.** The contract is a TypeScript type both apps import, which keeps the bridge
  one object on each side.
