# inlayer example

Shows the shared site in `example/web` and implements the app side of its bridge (`example/web/bridge.ts`).

```sh
# from the repo root
bun install
(cd example/web && bun run build)
# from packages/flutter/example
dart run inlayer:bundle ../../../example/web/out
flutter run
# from the repo root
maestro test -e APP_ID=dev.axonpack.inlayer.flutterexample -e HOST=flutter example/e2e/bridge-and-routing.yaml
maestro test -e APP_ID=dev.axonpack.inlayer.flutterexample example/e2e/media-android.yaml   # Android only
maestro test -e APP_ID=dev.axonpack.inlayer.flutterexample example/e2e/media-ios.yaml       # iOS only
```
