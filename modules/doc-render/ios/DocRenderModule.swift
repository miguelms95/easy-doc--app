import ExpoModulesCore
import PDFKit
import WebKit

public class DocRenderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DocRender")

    AsyncFunction("getPages") { (url: URL) -> [[String: Double]] in
      let document = try openPdf(url)
      return (0..<document.pageCount).map { index in
        let size = displaySize(document.page(at: index)!)
        return ["width": Double(size.width), "height": Double(size.height)]
      }
    }

    AsyncFunction("renderPage") { (url: URL, index: Int, widthPx: Int) -> String in
      guard let page = try openPdf(url).page(at: index) else {
        throw RenderError("Page \(index + 1) does not exist")
      }
      let size = displaySize(page)
      let scale = CGFloat(widthPx) / size.width
      let target = CGSize(width: CGFloat(widthPx), height: (size.height * scale).rounded())
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      let data = UIGraphicsImageRenderer(size: target, format: format).pngData { context in
        UIColor.white.setFill()
        context.fill(CGRect(origin: .zero, size: target))
        context.cgContext.translateBy(x: 0, y: target.height)
        context.cgContext.scaleBy(x: scale, y: -scale)
        page.draw(with: .cropBox, to: context.cgContext)
      }
      return try writeToCache(data, ext: "png")
    }

    AsyncFunction("wordToPdf") { (url: URL, promise: Promise) in
      WordConverter.convert(url) { result in
        switch result {
        case .success(let data):
          do { promise.resolve(try writeToCache(data, ext: "pdf")) } catch { promise.reject(error) }
        case .failure(let error):
          promise.reject(error)
        }
      }
    }.runOnQueue(.main)
  }
}

final class RenderError: GenericException<String> {
  override var reason: String { param }
}

private func openPdf(_ url: URL) throws -> PDFDocument {
  guard let document = PDFDocument(url: url) else { throw RenderError("This file is not a readable PDF") }
  if document.isLocked { throw RenderError("Password-protected PDFs are not supported yet") }
  return document
}

private func displaySize(_ page: PDFPage) -> CGSize {
  let box = page.bounds(for: .cropBox)
  return page.rotation % 180 == 0 ? box.size : CGSize(width: box.height, height: box.width)
}

private func writeToCache(_ data: Data, ext: String) throws -> String {
  let directory = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
  let file = directory.appendingPathComponent("\(UUID().uuidString).\(ext)")
  try data.write(to: file)
  return file.absoluteString
}

/// Loads the Word file in an off-screen web view and prints it to A4 pages.
private final class WordConverter: NSObject, WKNavigationDelegate {
  private static var active = Set<WordConverter>()
  private let webView: WKWebView
  private let completion: (Result<Data, Error>) -> Void

  static func convert(_ url: URL, completion: @escaping (Result<Data, Error>) -> Void) {
    let converter = WordConverter(completion: completion)
    active.insert(converter)
    converter.webView.loadFileURL(url, allowingReadAccessTo: url)
  }

  private init(completion: @escaping (Result<Data, Error>) -> Void) {
    let configuration = WKWebViewConfiguration()
    configuration.defaultWebpagePreferences.allowsContentJavaScript = false
    webView = WKWebView(frame: CGRect(x: 0, y: 0, width: 595, height: 842), configuration: configuration)
    self.completion = completion
    super.init()
    webView.navigationDelegate = self
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    // Give the document a moment to lay out before printing.
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.finish(.success(self.print())) }
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    finish(.failure(error))
  }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    finish(.failure(error))
  }

  private func print() -> Data {
    let renderer = UIPrintPageRenderer()
    renderer.addPrintFormatter(webView.viewPrintFormatter(), startingAtPageAt: 0)
    let paper = CGRect(x: 0, y: 0, width: 595, height: 842)
    renderer.setValue(paper, forKey: "paperRect")
    renderer.setValue(paper.insetBy(dx: 36, dy: 36), forKey: "printableRect")

    let data = NSMutableData()
    UIGraphicsBeginPDFContextToData(data, paper, nil)
    renderer.prepare(forDrawingPages: NSRange(location: 0, length: renderer.numberOfPages))
    for index in 0..<renderer.numberOfPages {
      UIGraphicsBeginPDFPage()
      renderer.drawPage(at: index, in: UIGraphicsGetPDFContextBounds())
    }
    UIGraphicsEndPDFContext()
    return data as Data
  }

  private func finish(_ result: Result<Data, Error>) {
    completion(result)
    Self.active.remove(self)
  }
}
