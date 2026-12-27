---
"@inlayer/web": minor
"@inlayer/react-native": minor
---

Calls take a timeout per method.

- `inlayer({ timeouts: { pickPhoto: 0 } })` on the page and `createBridge({ timeouts: { confirmPayment: 0 } })` in React Native override `timeoutMs` for the methods they name, in ms
- `0` means the call waits for its answer with no limit; a reload still fails it with `TIMEOUT`
- The keys come from the contract, so a name that isn't a method of the other side is a type error
