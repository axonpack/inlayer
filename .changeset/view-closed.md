---
"@inlayer/web": patch
"@inlayer/react-native": patch
---

A bridge handles its `InlayerView` going away and coming back.

- When the view unmounts, calls its page already got fail at once with `TIMEOUT` and the message `The view was closed`, instead of waiting for their timeout (or forever with `0`)
- Calls made while no view is mounted, or before a new view's page is ready, wait for that page instead of being lost
- The debug "never called inlayer()" hint stops when the view goes away
