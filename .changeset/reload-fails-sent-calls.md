---
"@inlayer/web": patch
"@inlayer/react-native": patch
---

A call the page already got fails at once when the page reloads.

- `bridge.web` calls sent to a page that then reloads reject at once with `TIMEOUT` and the message `The page reloaded`, instead of waiting out `timeoutMs`
- Calls still waiting for the page stay queued and go to the new page once it loads
