package dev.axonpack.inlayer

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import android.webkit.WebChromeClient.FileChooserParams
import androidx.core.content.FileProvider
import java.io.File

/**
 * Shares the camera's output file with the camera app. The Flutter and KMP hosts declare it in their
 * manifests under `${applicationId}.inlayer.files`, an authority of its own, so it can sit next to the
 * app's own providers.
 */
internal class InlayerFileProvider : FileProvider()

/**
 * `<input type=file>` on Android: the system picker, with the camera offered next to it when the input
 * takes images or videos, and the camera straight away when it has `capture`. Like
 * `InlayerWebViewModule` in React Native. One chooser per web view, one pick at a time.
 */
internal class InlayerFileChooser(private val context: Context) {
  private var outputs = emptyList<File>()

  /**
   * True when the input could use the camera, but the app declares `CAMERA` and doesn't hold it yet: a
   * camera app can't be started until it's granted, so ask for it first and then call [intent].
   */
  fun needsCameraPermission(params: FileChooserParams): Boolean = kinds(params).isNotEmpty() && cameraBlocked()

  private fun cameraBlocked(): Boolean {
    val declared = runCatching {
      context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions
    }.getOrNull().orEmpty()
    return Manifest.permission.CAMERA in declared &&
      context.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
  }

  /** What to start for [params]. Pass its result to [result]. */
  fun intent(params: FileChooserParams): Intent {
    val captures = if (cameraBlocked()) emptyList() else kinds(params).mapNotNull(::capture)
    if (params.isCaptureEnabled && captures.isNotEmpty()) return captures.first()
    return Intent.createChooser(params.createIntent(), null)
      .putExtra(Intent.EXTRA_INITIAL_INTENTS, captures.toTypedArray())
  }

  /** The files to hand back to the page: the photo or video taken, or what the picker returned. */
  fun result(resultCode: Int, data: Intent?): Array<Uri>? {
    val taken = outputs.firstOrNull { it.length() > 0 }.takeIf { resultCode == Activity.RESULT_OK }
    outputs.filter { it != taken }.forEach { it.delete() }
    outputs = emptyList()
    return taken?.let { arrayOf(uri(it)) } ?: FileChooserParams.parseResult(resultCode, data)
  }

  private fun kinds(params: FileChooserParams) =
    captureKinds(params.acceptTypes.toList()) { MimeTypeMap.getSingleton().getMimeTypeFromExtension(it) }

  private fun capture(kind: String): Intent? = runCatching {
    val (action, suffix) = if (kind == "image") MediaStore.ACTION_IMAGE_CAPTURE to ".jpg" else MediaStore.ACTION_VIDEO_CAPTURE to ".mp4"
    val dir = File(context.cacheDir, CAPTURE_DIR).apply { mkdirs() }
    val file = File.createTempFile(kind, suffix, dir)
    outputs = outputs + file
    Intent(action)
      .putExtra(MediaStore.EXTRA_OUTPUT, uri(file))
      .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
  }.getOrNull()

  private fun uri(file: File): Uri = FileProvider.getUriForFile(context, "${context.packageName}.inlayer.files", file)

  companion object {
    /** Under the app's cache dir; the hosts' `inlayer_file_paths.xml` shares it. */
    const val CAPTURE_DIR = "inlayer-capture"

    /**
     * Which of `image` and `video` an input with these `accept` types can capture. No types, an empty
     * one or a wildcard takes both. Extensions such as `.png` go through [mimeOf].
     */
    fun captureKinds(accept: List<String>, mimeOf: (extension: String) -> String?): List<String> {
      val types = accept.filter { it.isNotBlank() }
        .map { if (it.startsWith(".")) mimeOf(it.drop(1)) ?: it else it }
      if (types.isEmpty() || "*/*" in types) return listOf("image", "video")
      return listOf("image", "video").filter { kind -> types.any { it.startsWith("$kind/") } }
    }
  }
}
