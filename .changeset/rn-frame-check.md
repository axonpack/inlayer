---
"@inlayer/react-native": patch
"@inlayer/web": patch
---

The bridge refuses messages from frames inside the page in React Native, as the spec says.

- A same-origin `<iframe>` used to get the bridge, because the built-in web view didn't say which frame sent a message. Its calls now get `FORBIDDEN`, and it can't open the queue, answer the app's calls or reset the bridge
- On Android web views without `WEB_MESSAGE_LISTENER`, which can't tell frames apart, the bridge doesn't connect
- `onMessage` events carry `mainFrame`
- The page-side and JavaScript host peer ignores `ready` and replies from a frame or another origin, like the Flutter and KMP hosts
