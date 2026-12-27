package dev.axonpack.inlayer

import kotlin.test.Test
import kotlin.test.assertEquals

class ContractTest {
    @Test
    fun warnsAboutMissingAndExtraHandlers() {
        val warnings =
            contractWarnings("""{"version":1,"native":["getUser","track"],"web":[]}""", setOf("getUser", "extra"))
        assertEquals(
            listOf(
                "inlayer: no handler for \"track\", which the contract lists",
                "inlayer: handler \"extra\" isn't in the contract",
            ),
            warnings,
        )
    }

    @Test
    fun pageOriginIsTheDevServerOnlyInDebugBuilds() {
        assertEquals("http://10.0.2.2:3000", pageOrigin("http://10.0.2.2:3000/app", true, "https://inlayer.localhost"))
        assertEquals(
            "https://inlayer.localhost",
            pageOrigin("http://10.0.2.2:3000", false, "https://inlayer.localhost"),
        )
        assertEquals("https://inlayer.localhost", pageOrigin(null, true, "https://inlayer.localhost"))
    }
}
