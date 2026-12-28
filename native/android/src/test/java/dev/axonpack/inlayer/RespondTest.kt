package dev.axonpack.inlayer

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Runs [respond] against the shared fixture in `spec/fixtures/responses.json`. */
class RespondTest {
  @Test fun fixtures() {
    val json = JSONObject(javaClass.classLoader!!.getResource("responses.json")!!.readText())
    val filesJson = json.getJSONObject("files")
    val files = filesJson.keys().asSequence().associateWith { filesJson.getString(it).toByteArray() }
    val table = parseRouteTable(json.getJSONObject("table").toString())
    val cases = json.getJSONArray("cases")
    for (i in 0 until cases.length()) {
      val case = cases.getJSONObject(i)
      val path = case.getString("path")
      val served = respond(path, table, { it in files }, { files[it] }) { if (it == "html") "text/html" else null }
      assertEquals(path, case.getInt("status"), served.status)
      val headers = case.getJSONObject("headers")
      for (name in headers.keys()) assertEquals("$path $name", headers.getString(name), served.headers[name])
      val absent = case.getJSONArray("absent")
      for (j in 0 until absent.length()) assertNull("$path ${absent.getString(j)}", served.headers[absent.getString(j)])
      assertEquals(path, case.getString("body"), served.body.decodeToString())
    }
  }

  @Test fun byteRanges() {
    val body = "0123456789".toByteArray()
    fun get(range: String?) = slice(range, mutableMapOf(), body)
    assertEquals(200, get(null).status)
    assertEquals("10", get(null).headers["Content-Length"])
    assertEquals("234", get("bytes=2-4").body.decodeToString())
    assertEquals(206, get("bytes=2-4").status)
    assertEquals("bytes 2-4/10", get("bytes=2-4").headers["Content-Range"])
    assertEquals("3", get("bytes=2-4").headers["Content-Length"])
    assertEquals("789", get("bytes=7-").body.decodeToString())
    assertEquals("789", get("bytes=-3").body.decodeToString())
    assertEquals("bytes 8-9/10", get("bytes=8-99").headers["Content-Range"])
    assertEquals(416, get("bytes=10-").status)
    assertEquals("bytes */10", get("bytes=10-").headers["Content-Range"])
    assertEquals(416, get("bytes=5-2").status)
    assertEquals(200, get("bytes=0-1,3-4").status)
    assertEquals(200, get("items=0-1").status)
    assertEquals(200, get("bytes=-").status)
  }
}
