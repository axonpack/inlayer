package dev.axonpack.inlayer

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/** Runs [respond] against `spec/fixtures/responses.json`, like the Android core. */
class RespondTest {
    @Test
    fun fixtures() {
        val json = Json.parseToJsonElement(specFixtures.getValue("responses.json")).jsonObject
        val files =
            json.getValue("files").jsonObject.mapValues {
                it.value.jsonPrimitive.content
                    .encodeToByteArray()
            }
        val table = decodeRouteTable(json.getValue("table").toString())
        for (case in json.getValue("cases").jsonArray.map { it.jsonObject }) {
            val path = case.getValue("path").jsonPrimitive.content
            val served =
                respond(path, table, { it in files }, { files[it] }) {
                    if (it ==
                        "html"
                    ) {
                        "text/html"
                    } else {
                        null
                    }
                }
            assertEquals(case.getValue("status").jsonPrimitive.int, served.status, path)
            for ((name, value) in case.getValue("headers").jsonObject) {
                assertEquals(value.jsonPrimitive.content, served.headers[name], "$path $name")
            }
            for (name in case.getValue("absent").jsonArray) {
                assertNull(served.headers[name.jsonPrimitive.content], "$path $name")
            }
            assertEquals(case.getValue("body").jsonPrimitive.content, served.body.decodeToString(), path)
        }
    }
}
