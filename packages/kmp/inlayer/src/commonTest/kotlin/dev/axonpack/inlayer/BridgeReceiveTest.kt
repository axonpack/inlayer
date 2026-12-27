package dev.axonpack.inlayer

import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Runs the receiver against `spec/fixtures/rpc.json`. */
class BridgeReceiveTest {
    @Test
    fun fixtures() =
        runTest {
            val fixture = Json.parseToJsonElement(specFixtures.getValue("rpc.json")).jsonObject
            for (case in fixture.getValue("cases").jsonArray.map { it.jsonObject }) {
                val calls = mutableListOf<JsonElement>()
                var reports = 0
                val bridge =
                    Bridge().apply {
                        origin = fixture.getValue("origin").jsonPrimitive.content
                        onWebError = { message, _ -> if (message.startsWith("Protocol mismatch")) reports++ }
                    }
                bridge.handleJson("echo") {
                    calls.add(call("echo", it))
                    it.getOrNull(0)
                }
                bridge.handleJson("fail") {
                    calls.add(call("fail", it))
                    error("boom")
                }
                bridge.handleJson("failWith") {
                    calls.add(call("failWith", it))
                    throw BridgeException(it[0].jsonPrimitive.content, "boom")
                }
                bridge.handleJson("log") {
                    calls.add(call("log", it))
                    null
                }

                val from = case.getValue("from").jsonObject
                val reply =
                    bridge.receive(
                        case.getValue("message").jsonPrimitive.content,
                        from.getValue("origin").jsonPrimitive.content,
                        from.getValue("mainFrame").jsonPrimitive.boolean,
                    )
                val name = case.getValue("name").jsonPrimitive.content
                val want = case.getValue("reply")
                assertEquals(want, comparable(reply?.let(Json::parseToJsonElement) ?: JsonNull, want), name)
                assertEquals(case.getValue("calls").jsonArray.toList(), calls, name)
                assertEquals(case["report"]?.jsonPrimitive?.int ?: 0, reports, name)
            }
        }

    @Test
    fun reportsAnotherVersionOncePerLoad() =
        runTest {
            val reports = mutableListOf<String>()
            val bridge =
                Bridge().apply {
                    origin = "https://inlayer.localhost"
                    onWebError = { message, _ -> reports += message }
                }

            suspend fun page(text: String) = bridge.receive(text, bridge.origin, mainFrame = true)
            page("""{"v":1,"ready":true}""")
            page("""{"v":1,"ready":true}""")
            assertEquals(1, reports.size)
            assertTrue("the page speaks 1 and the app speaks 2" in reports.single())
            page(Bridge.LOAD_MARKER)
            page("""{"v":1,"ready":true}""")
            assertEquals(2, reports.size)
        }

    @Test
    fun hintsWhenThePageSendsNoReady() =
        runTest {
            var hints = 0
            val bridge =
                Bridge().apply {
                    origin = "https://inlayer.localhost"
                    scope = backgroundScope
                    onNoReady = { hints++ }
                }

            suspend fun page(text: String) = bridge.receive(text, bridge.origin, mainFrame = true)
            page(Bridge.LOAD_MARKER)
            advanceTimeBy(9_999)
            assertEquals(0, hints)
            advanceTimeBy(2)
            assertEquals(1, hints)
            page(Bridge.LOAD_MARKER)
            page("""{"v":2,"ready":true}""")
            advanceTimeBy(10_001)
            assertEquals(1, hints)
            // A closed view doesn't hint later.
            page(Bridge.LOAD_MARKER)
            bridge.detach()
            advanceTimeBy(10_001)
            assertEquals(1, hints)
        }

    private fun call(
        method: String,
        args: JsonArray,
    ) = JsonArray(listOf(JsonPrimitive(method), args))

    // Errors compare by code, and by message only when the case gives one.
    private fun comparable(
        reply: JsonElement,
        want: JsonElement,
    ): JsonElement {
        val obj = reply as? JsonObject ?: return reply
        val error = obj["error"]?.jsonObject ?: return obj
        val wantError = (want as? JsonObject)?.get("error") as? JsonObject
        val kept =
            if (wantError?.containsKey("message") ==
                true
            ) {
                error
            } else {
                JsonObject(mapOf("code" to error.getValue("code")))
            }
        return JsonObject(obj + ("error" to kept))
    }
}
