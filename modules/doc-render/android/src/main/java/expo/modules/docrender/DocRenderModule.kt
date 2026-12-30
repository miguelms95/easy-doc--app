package expo.modules.docrender

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID

class DocRenderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DocRender")

    AsyncFunction<String?, String>("displayName") { uri ->
      val columns = arrayOf(OpenableColumns.DISPLAY_NAME)
      appContext.reactContext!!.contentResolver.query(Uri.parse(uri), columns, null, null, null)
        ?.use { if (it.moveToFirst()) it.getString(0) else null }
    }

    AsyncFunction("getPages") { uri: String ->
      withPdf(uri) { pdf ->
        (0 until pdf.pageCount).map { index ->
          pdf.openPage(index).use { mapOf("width" to it.width, "height" to it.height) }
        }
      }
    }

    AsyncFunction("renderPage") { uri: String, index: Int, widthPx: Int ->
      withPdf(uri) { pdf ->
        pdf.openPage(index).use { page ->
          val height = widthPx * page.height / page.width
          val bitmap = Bitmap.createBitmap(widthPx, height, Bitmap.Config.ARGB_8888)
          bitmap.eraseColor(Color.WHITE)
          page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
          val file = File(appContext.reactContext!!.cacheDir, "${UUID.randomUUID()}.png")
          file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
          bitmap.recycle()
          Uri.fromFile(file).toString()
        }
      }
    }

    AsyncFunction<String, String>("wordToPdf") { _ ->
      throw CodedException("ERR_WORD_UNSUPPORTED", "Word files can't be opened on Android yet. PDFs work.", null)
    }
  }

  private fun <T> withPdf(uri: String, block: (PdfRenderer) -> T): T {
    val path = Uri.parse(uri).path ?: throw CodedException("ERR_PDF", "Invalid file", null)
    return ParcelFileDescriptor.open(File(path), ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
      PdfRenderer(descriptor).use(block)
    }
  }
}
