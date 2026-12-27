---
"@inlayer/web": patch
---

`inlayer build static` no longer fails in a folder with no `build` script. When `package.json` is missing or has no `build` script, it says so, skips the build and uses the files on disk.
