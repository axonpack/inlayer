package dev.axonpack.inlayer

import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds

/** The host calling the page: the shared fixture, reloads, typed handlers and name checks. */
class BridgeCallTest {
    private val origin = "https://inlayer.localhost"
    private val sent = mutableListOf<String>()
    private val bridge =
        Bridge(timeout = 5.seconds).also {
            it.origin = origin
            it.transport = { text -> sent += text }
        }

    private suspend fun page(text: String) = bridge.receive(text, origin, mainFrame = true)

    /** Runs `spec/fixtures/rpc-caller.json`. The KMP bridge is a host, so it runs every case. */
    @Test
    fun fixtures() =
        runTest {
            val fixture = Json.parseToJsonElement(specFixtures.getValue("rpc-caller.json")).jsonObject
            val fixtureOrigin = fixture.getValue("origin").jsonPrimitive.content
            val timeoutMs = fixture.getValue("timeoutMs").jsonPrimitive.long
            val timeouts =
                fixture
                    .getValue(
                        "timeouts",
                    ).jsonObject
                    .mapValues { it.value.jsonPrimitive.long.milliseconds }
            for (case in fixture.getValue("cases").jsonArray.map { it.jsonObject }) {
                val name = case.getValue("name").jsonPrimitive.content
                val out = mutableListOf<JsonObject>()
                val ids = mutableListOf<String>()
                var reports = 0
                val host =
                    Bridge(timeout = timeoutMs.milliseconds, timeouts = timeouts).also {
                        it.origin = fixtureOrigin
                        it.onWebError = { _, _ -> reports++ }
                        it.transport = { text ->
                            val message = Json.parseToJsonElement(text).jsonObject
                            message["id"]?.jsonPrimitive?.content?.let { id -> if (id !in ids) ids += id }
                            out += message
                        }
                    }
                val calls = mutableListOf<Deferred<Result<JsonElement?>>>()

                suspend fun receive(text: String) = host.receive(text, fixtureOrigin, mainFrame = true)

                for (step in case.getValue("steps").jsonArray.map { it.jsonObject }) {
                    val args = step["args"]?.jsonArray?.toList() ?: emptyList()
                    when {
                        "call" in step -> {
                            val method = step.getValue("call").jsonPrimitive.content
                            calls += async { runCatching { host.callJson(method, args) } }
                        }

                        "signal" in step -> {
                            host.sendJson(step.getValue("signal").jsonPrimitive.content, args)
                        }

                        "receive" in step -> {
                            receive(step.getValue("receive").jsonPrimitive.content)
                        }

                        "reply" in step -> {
                            val id = ids[step.getValue("reply").jsonPrimitive.int]
                            val message = step.getValue("message").jsonObject + ("id" to JsonPrimitive(id))
                            receive(JsonObject(message).toString())
                        }

                        "advance" in step -> {
                            advanceTimeBy(step.getValue("advance").jsonPrimitive.long)
                        }

                        "load" in step -> {
                            receive(Bridge.LOAD_MARKER)
                        }

                        "detach" in step -> {
                            // The next view connects its own transport; here it's the same recorder.
                            val transport = host.transport
                            host.detach()
                            host.transport = transport
                        }
                    }
                    runCurrent()
                }

                val sent =
                    out.map { message ->
                        val id = message["id"]?.jsonPrimitive?.content ?: return@map message
                        JsonObject(message + ("id" to JsonPrimitive("#${ids.indexOf(id)}")))
                    }
                assertEquals(case.getValue("sent").jsonArray.toList(), sent, name)
                val settled =
                    calls.map { call ->
                        if (!call.isCompleted) return@map JsonNull
                        call.getCompleted().fold(
                            { JsonObject(mapOf("value" to (it ?: JsonNull))) },
                            { JsonObject(mapOf("code" to JsonPrimitive((it as BridgeException).code))) },
                        )
                    }
                assertEquals(case.getValue("settled").jsonArray.toList(), settled, name)
                assertEquals(case["report"]?.jsonPrimitive?.int ?: 0, reports, name)
                calls.forEach { it.cancel() }
            }
        }

    @Test
    fun loadMarkerFromAnotherFrameIsIgnored() =
        runTest {
            page("""{"v":2,"ready":true}""")
            bridge.receive("__inlayer:load", origin, mainFrame = false)
            bridge.receive("__inlayer:load", "https://example.com", mainFrame = true)
            bridge.send("ping")
            assertEquals(1, sent.size)
        }

    @Test
    fun typedHandler() =
        runTest {
            bridge.handle("add") { arg<Int>(0) + arg<Int>(1) }
            assertEquals(
                """{"v":2,"id":"1","ok":true,"value":5}""",
                page("""{"v":2,"id":"1","method":"add","args":[2,3]}"""),
            )
        }

    @Test
    fun rejectsDollarAndInvalidNames() {
        assertFailsWith<IllegalArgumentException> { bridge.send("\$ping") }
        assertFailsWith<IllegalArgumentException> { bridge.handle("\$track") { 1 } }
        assertFailsWith<IllegalArgumentException> { bridge.handle("bad name") { 1 } }
    }
}
