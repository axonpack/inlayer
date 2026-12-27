---
"@inlayer/react-native": patch
---

Security: paths that climb out of `inlayer-www` get the 404 page.

- A path that, percent-decoded once, has a `..` segment (`/..%2Fsecret`, `/a/%2e%2e/x`), a NUL or a backslash is answered with `/404.html` and status 404 on iOS and Android
