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
}
