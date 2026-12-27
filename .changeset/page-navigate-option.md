---
"@inlayer/web": minor
---

`inlayer({ navigate })` hands the app's navigations to the page's own router.

- Pass `navigate: (path) => router.push(path)` with React Router, Vue Router or any other router, so the page moves without a reload
- Without it, Next's router is used as before, and other pages load the path
