# dev.axonpack:inlayer reference

Everything the library exports, in package `dev.axonpack.inlayer`. The [README](README.md) is the
guide, and `spec/RPC.md` and `spec/ROUTES.md` in the repo describe the protocol and the serving. The
public API is recorded in `inlayer/api/`.

## `InlayerView`

```kotlin
@Composable
fun InlayerView(
    state: InlayerState,
    bridge: Bridge,
    modifier: Modifier = Modifier,
    rules: List<RouteRule> = emptyList(),
    onNativeRoute: (path: String) -> Unit = {},
    media: MediaPolicy = MediaPolicy.Prompt,
    devServerUrl: String? = null,
)
```

Shows the bundled `inlayer-www` folder from the app origin, opening at `state.initialPath`, with
`bridge` connected to the page.

| Parameter       | What it does                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------- |
| `state`         | From `rememberInlayerState`                                                                  |
| `bridge`        | The app's side of the bridge                                                                 |
| `modifier`      | Layout                                                                                       |
| `rules`         | Rules for paths the web app doesn't own. Other origins open in the system browser by default |
| `onNativeRoute` | Called for a navigation a `native` rule matched                                              |
| `media`         | How the page's camera and microphone requests are answered                                   |
| `devServerUrl`  | In debug builds, loads this dev server instead of the bundle. Release builds ignore it       |

In debug builds the view also compares the bridge's handlers with `_inlayer/contract.json` when the
build has one, and logs missing and extra names.

## `rememberInlayerState` and `InlayerState`

| Member                                    | What it does                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| `rememberInlayerState(initialPath = "/")` | Creates and remembers the state                                           |
| `initialPath: String`                     | The path the view opens at                                                |
| `navigate(path: String)`                  | Sends the page to `path` with its own router, once the page is ready      |
| `goBack(): Boolean`                       | Goes back in the page's history; false when there's nothing to go back to |
| `reload()`                                | Reloads the page                                                          |

## `Bridge`

| Member                                                                                 | What it does                                                                                                                |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Bridge(timeout: Duration = 30.seconds, timeouts: Map<String, Duration> = emptyMap())` | Creates a bridge. `timeouts` overrides `timeout` per page method, and `Duration.ZERO` there means no timeout                |
| `handle(method) { … }`                                                                 | Registers a method the page can call. Read arguments with `arg<T>(index)`; return the value, or `Unit` for none             |
| `handleJson(method) { args: JsonArray -> JsonElement? }`                               | The same with raw JSON; return null for no value                                                                            |
| `call<R>(method)`, `call<A, R>(method, a)`, `call<A, B, R>(method, a, b)`              | Calls a page method and returns its value. Suspends. Throws `BridgeException`                                               |
| `callJson(method, args: List<JsonElement> = emptyList()): JsonElement?`                | The same with raw JSON                                                                                                      |
| `send(method)`, `send<A>(method, a)`                                                   | Sends a page method as a signal, without waiting                                                                            |
| `sendJson(method, args: List<JsonElement> = emptyList())`                              | The same with raw JSON                                                                                                      |
| `onWebError: ((message: String, stack: String?) -> Unit)?`                             | The page's uncaught errors and rejections, a protocol mismatch (once per page load) and a reload after the renderer stopped |
| `timeout: Duration`, `timeouts: Map<String, Duration>`                                 | The values given to the constructor                                                                                         |

Method names match `^[A-Za-z_][A-Za-z0-9_]*$`. `handle`, `call` and `send` throw
`IllegalArgumentException` for other names, including any name that starts with `$`. Use the bridge
from the main thread.

## `Args`

| Member                  | What it does                                                            |
| ----------------------- | ----------------------------------------------------------------------- |
| `arg<T>(index: Int): T` | Decodes argument `index` as `T`; a missing argument decodes from `null` |
| `json: JsonArray`       | The raw arguments                                                       |

## `BridgeException`

`BridgeException(code: String, message: String)`, an `Exception` with `code`. A call fails with it
when the page answers with an error, when no answer arrives in time (`TIMEOUT`), or when the page
reloads after it got the call (`TIMEOUT`, `The page reloaded`), or when the `InlayerView` goes away
after the page got it (`TIMEOUT`, `The view was closed`; calls and sends still queued go to the next
view that uses the bridge). The code is one of `UNKNOWN_METHOD`,
`FORBIDDEN`, `HANDLER_FAILED`, `VERSION`, `TIMEOUT`, `UNAVAILABLE`, or the page's own uppercase
code. A handler that throws a `BridgeException` with an uppercase code that isn't one of those sends
that code to the page; any other exception becomes `HANDLER_FAILED`.

## `MediaPolicy`

`enum class MediaPolicy { Deny, Prompt, Grant }`

| Value    | What it does                                                                         |
| -------- | ------------------------------------------------------------------------------------ |
| `Deny`   | Every request is refused                                                             |
| `Prompt` | Granted, and the system asks for a permission the app doesn't hold yet (the default) |
| `Grant`  | Granted when the app already holds the permission, with no prompt                    |

## `RouteRule` and `RouteTarget`

```kotlin
class RouteRule(val match: Regex, val target: RouteTarget)
enum class RouteTarget { Web, Native, External }
```

Rules are checked in order and the first whose `match` fits the path (or the full URL, off the app
origin) decides. `Web` loads in the view, `Native` calls `onNativeRoute`, `External` opens the system
browser.
