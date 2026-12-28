---
"@inlayer/web": minor
---

`inlayer build` takes `--fallback <file>` for frameworks whose single-page shell isn't `index.html`.

- `inlayer build static --fallback /200.html` serves that file for a path nothing else matches, as SvelteKit's `adapter-static` needs when it prerenders `/` and writes its shell to `200.html`. `spa` builds accept it too
- The build fails with exit code 1 when the file isn't in the export
