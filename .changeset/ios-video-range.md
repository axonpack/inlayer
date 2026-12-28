---
"@inlayer/react-native": patch
---

- iOS: a page's video plays inline by default (`allowsInlineMediaPlayback`); pass the prop to turn it off.
- iOS: the scheme handler answers `Range` requests with 206 and `Content-Range` (416 past the end) and sends `Content-Length` and `Accept-Ranges`, so video seeks. The same handler serves the Flutter host, and KMP's iOS handler now does the same.
