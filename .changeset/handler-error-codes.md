---
"@inlayer/web": minor
"@inlayer/react-native": minor
---

Handlers can fail a call with their own error code.

- A handler that throws an error with an uppercase `code` that isn't a protocol code, such as `new InlayerError("OUT_OF_STOCK", "Sold out")`, rejects the caller with that `code` and message, in both directions
- A lowercase code or a protocol code (`TIMEOUT`, `FORBIDDEN` and the others) still arrives as `HANDLER_FAILED`
- `InlayerError` takes any code string, typed as `ErrorCode` plus your own
