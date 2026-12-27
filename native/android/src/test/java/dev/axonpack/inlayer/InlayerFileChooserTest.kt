package dev.axonpack.inlayer

import org.junit.Assert.assertEquals
import org.junit.Test

class InlayerFileChooserTest {
  private val mime = mapOf("png" to "image/png", "pdf" to "application/pdf")

  private fun kinds(vararg accept: String) = InlayerFileChooser.captureKinds(accept.toList()) { mime[it] }

  @Test
  fun anyTypeTakesPhotosAndVideos() {
    assertEquals(listOf("image", "video"), kinds())
    assertEquals(listOf("image", "video"), kinds(""))
    assertEquals(listOf("image", "video"), kinds("*/*"))
  }

  @Test
  fun acceptTypesPickTheCamera() {
    assertEquals(listOf("image"), kinds("image/*"))
    assertEquals(listOf("video"), kinds("video/mp4"))
    assertEquals(listOf("image"), kinds(".png", ".pdf"))
    assertEquals(emptyList<String>(), kinds("application/pdf"))
  }
}
