# inlayer

inlayer runs a static web build (a Next.js export, a single-page app or a plain static site) inside a
native app. The app serves the files from a fixed origin inside the app, with no local server,
resolves every route from the build's own output, and gives the page typed calls to native code and
back.

Docs: [axonpack.dev/docs/inlayer](https://axonpack.dev/docs/inlayer/)

| Folder                  | What it holds                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| `spec/`                 | The rules every platform follows (serving, the bridge protocol, the web build) and their fixtures |
| `native/`               | The iOS and Android code every host builds on                                                     |
| `packages/web`          | [`@inlayer/web`](packages/web): what the web app imports, plus the build step                     |
| `packages/react-native` | [`@inlayer/react-native`](packages/react-native): the React Native host for iOS and Android       |
| `packages/flutter`      | [`inlayer`](packages/flutter) on pub.dev: the Flutter host for iOS and Android                    |
| `packages/kmp`          | [`dev.axonpack:inlayer`](packages/kmp): the Kotlin Multiplatform host for Android and iOS         |
| `example/web`           | A Next.js site every example app bundles                                                          |

## Storage

The origin never changes (`inlayer://localhost` on iOS, `https://inlayer.localhost` on Android), so
the page's `localStorage` and `IndexedDB` stay across launches and app updates, like a site's in a
browser. A few limits:

- Cookies don't work on iOS, where the page is served on a custom scheme. Keep state in
  `localStorage` or `IndexedDB`, or ask the app.
- The system can clear web storage when the device runs low on space, and clearing the app's data
  removes it.
- Android's web view writes `localStorage` to disk a few seconds after a change. If the app is
  killed within those seconds, the change is lost. `IndexedDB` writes are on disk once their
  transaction completes.
- Keep tokens and keys out of web storage. Add a method to the contract that the app backs with the
  Keychain on iOS or the Keystore on Android, and call it from the page.

`example/e2e/storage.yaml` checks that both survive a restart in every host's example.

## Compatibility

| Part                         | Supported                                                                                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web app                      | Next.js 15 and 16 (App Router and Pages Router, `output: 'export'` only), Vite, Vue with vue-router, Nuxt (`ssr: false`), SvelteKit (`adapter-static`), plain static sites |
| `@inlayer/react-native`      | React Native 0.80 or later with the New Architecture, React 19, iOS 15.1+, Android 7 (API 24)+. The config plugin needs Expo SDK 55 or later                               |
| `inlayer` (Flutter)          | Flutter 3.50 or later (Dart 3.14), iOS 15.1+, Android 7 (API 24)+                                                                                                          |
| `dev.axonpack:inlayer` (KMP) | Kotlin 2.5.0, Compose Multiplatform 1.13.0, Android 7 (API 24)+, iOS (device and Apple silicon simulator)                                                                  |
| Bridge protocol              | Version 2 (`spec/RPC.md`)                                                                                                                                                  |

All four packages share one version. A page and an app work together when they have the same major
version and speak the same protocol version. A page built with another protocol version gets a
`Protocol mismatch` report and its calls fail with `VERSION`. Upgrade `@inlayer/web` and the host
package together.

## Features by host

`Yes` is in the current release. `1.0` is planned for the 1.0.0 release and isn't built yet.

| Feature                                                    | React Native       | Flutter | KMP |
| ---------------------------------------------------------- | ------------------ | ------- | --- |
| Fixed origin, route table, `404.html`                      | Yes                | Yes     | Yes |
| Typed calls both ways, `$` signals, protocol version check | Yes                | Yes     | Yes |
| Calls lost to a reload fail with `TIMEOUT`                 | Yes                | Yes     | Yes |
| Error code from a thrown error                             | Yes                | Yes     | Yes |
| Timeout per method                                         | Yes                | Yes     | Yes |
| Go back, with the Android back button and iOS swipe-back   | Yes                | Yes     | Yes |
| `navigate(path)`                                           | Yes                | Yes     | Yes |
| Reload                                                     | Yes                | Yes     | Yes |
| Dev server URL in debug builds                             | Yes                | Yes     | Yes |
| Debug check of handler names against `contract.json`       | No, types cover it | Yes     | Yes |
| Reload after the renderer stops, reported to `onWebError`  | Yes                | Yes     | Yes |
| `window.open` and `target="_blank"` follow the route rules | Yes                | Yes     | Yes |
| Camera and microphone policy (`deny`, `prompt`, `grant`)   | Yes                | Yes     | Yes |
| Camera capture from a file input on Android                | Yes                | Yes     | Yes |
| Android file and content access off                        | Yes                | Yes     | Yes |
| Page inspectable in debug builds only                      | Yes                | Yes     | Yes |

## Limits

- Only the bundled pages get the bridge, and only in the main frame on the app origin. Frames and
  other origins get `FORBIDDEN`. Remote pages get no bridge.
- Route rules see only full page loads. A client-side router navigation (Next's `Link`, React Router)
  never reaches them, so a `native` or `external` rule on an in-app path doesn't fire for it. Use a
  plain `<a>`, `location.assign` or a bridge method for paths a rule owns.
- Next.js works only with `output: 'export'`. There's no server, so no API routes, middleware or
  image optimization.
- Cookies don't work on iOS (see [Storage](#storage)). Service workers aren't supported.
- Requests to your API carry the app origin, so the API must allow `inlayer://localhost` and
  `https://inlayer.localhost` in its CORS rules (`spec/ROUTES.md`).
- On Android the app has to keep folders that start with `_` in its assets and needs the `INTERNET`
  permission. Each host README has the setting.
- Every HTML page carries a strict Content Security Policy. WebAssembly and scripts from a CDN need
  `--csp` (`packages/web/README.md`).
- Arguments and results are JSON. Send binary data as base64, which is about a third larger, and keep
  each message small. There are no streams, no cancellation and no subscribe API.
- The web bundle ships inside the app. Changing it needs an app release.

## Development

Bun 1.4.2 and Node 24.

```sh
bun install
bun run build
bun run test
bun run check-types
bun run lint
bun run format
```

`example/web` builds with `bun run build` (for the app) or `bun run build:browser`.
`bun run check:variants` there builds it four ways and checks which `.inlayer.*` files each build
used. The native tests are `xcrun swift test` in `native/ios` and `./gradlew testDebugUnitTest` in
`native/android`. The Flutter package runs `flutter test` and `dart analyze` in `packages/flutter`.

The Maestro flows in `example/e2e` run against every host's example app. `scripts/e2e.sh build
<rn|flutter|kmp> <android|ios>` builds one (after `example/web` is built) and prints its path, and
`scripts/e2e.sh test <host> <os> <path>` installs it on the running emulator or simulator and runs
the flows. `.github/workflows/e2e.yml` does both for all six combinations every night, and can be
started by hand from the Actions tab.

## Releasing

Add a changeset with `bun run changeset` for each change a user can see. When changesets reach
`main`, the release workflow opens a "Version Packages" PR that bumps the versions, writes the
changelogs and updates `bun.lock`. Merging that PR publishes each package whose new version isn't on
npm yet, `@inlayer/web` first. npm accepts the upload through trusted publishing for
`.github/workflows/release.yml`, so the repository holds no npm token. `DRY_RUN=1 bun run release`
packs both packages and runs `npm publish --dry-run` without tagging anything.

Every package shares one version. Changesets bumps `@inlayer/web` and `@inlayer/react-native`
together, and the Version Packages PR runs `scripts/versions.sh sync`, which writes the same version
into `packages/flutter/pubspec.yaml`, `VERSION_NAME` in `packages/kmp/gradle.properties` and the
setup snippet in `packages/kmp/README.md`, and
renames a leading `## Unreleased` in `packages/flutter/CHANGELOG.md` to that version. CI runs
`scripts/versions.sh` and fails when any of the four differ. Add Flutter notes under
`## Unreleased` as changes land.

The Flutter package and the KMP library still publish by hand. After the Version Packages
PR is merged, push `inlayer-v<version>` (pub.dev) or `inlayer-kmp-v<version>` (Maven Central), or run
"Publish Flutter" or "Publish KMP" from the Actions tab on `main`, which publishes the version in
`pubspec.yaml` or `VERSION_NAME`. Runs from any other branch are skipped. Each workflow runs in
its `pub.dev` or `maven-central` environment, which accepts only its tag pattern and `main`. pub.dev uses OIDC, so it needs no
secret. Maven Central takes five `ORG_GRADLE_PROJECT_*` secrets: the Portal token pair and the
signing key, its id and its password.

Before tagging a release:

- [ ] `scripts/versions.sh` passes and the changelogs name every change a user can see.
- [ ] `ci.yml`, `ios.yml` and a manual run of `e2e.yml` on the release commit are green.
- [ ] Swipe-back, by hand on an iOS simulator or device in each example app (React Native, Flutter,
      KMP). Maestro can't start WebKit's gesture. Open a second page, swipe from the left edge, and
      check that the page goes back one entry.
- [ ] After publishing, `npm view @inlayer/web version` and `npm view @inlayer/react-native version`,
      the version on pub.dev and the version on Maven Central all show the new number.

## License

MIT
