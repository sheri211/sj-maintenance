import UIKit
import WebKit

final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler {
    private var webView: WKWebView!
    private var downloadTarget: URL?

    // prompt() is the only synchronous call from the page to the app; it carries the storage bridge.
    private let bridge = """
    window.SJStore={load:()=>JSON.parse(prompt("sj:load")),save:text=>prompt("sj:save",text)==="ok"};
    window.SJSessionStore={load:()=>JSON.parse(prompt("sj:session-load")),save:text=>prompt("sj:session-save",text)==="ok"};
    window.print=()=>window.webkit.messageHandlers.sjPrint.postMessage("");
    """

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.027, green: 0.031, blue: 0.039, alpha: 1)
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(AssetHandler(), forURLScheme: "sj")
        configuration.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        configuration.userContentController.add(self, name: "sjPrint")
        webView = WKWebView(frame: view.bounds, configuration: configuration)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = self
        webView.uiDelegate = self
        view.addSubview(webView)
        webView.load(URLRequest(url: URL(string: "sj://app/index.html")!))
    }

    private func isOwnPage(_ url: URL?) -> Bool { url?.scheme == "sj" && url?.host == "app" }

    private func openExternally(_ url: URL) {
        if url.scheme == "https" { UIApplication.shared.open(url) }
    }

    // MARK: navigation

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if #available(iOS 14.5, *), action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if isOwnPage(url) || url.scheme == "blob" || url.scheme == "about" { return decisionHandler(.allow) }
        openExternally(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { openExternally(url) }
        return nil
    }

    // MARK: dialogs and storage bridge

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "باشه", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "انصراف", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "تأیید", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        guard frame.isMainFrame, isOwnPage(frame.request.url) else { return completionHandler(nil) }
        switch prompt {
        case "sj:load": completionHandler(Storage.load())
        case "sj:save": completionHandler(Storage.save(defaultText ?? "") ? "ok" : "failed")
        case "sj:session-load": completionHandler(Storage.loadSession())
        case "sj:session-save": completionHandler(Storage.saveSession(defaultText ?? "") ? "ok" : "failed")
        default: completionHandler(nil)
        }
    }

    // MARK: printing and backup export

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "sjPrint", isOwnPage(message.frameInfo.request.url) else { return }
        let printer = UIPrintInteractionController.shared
        printer.printFormatter = webView.viewPrintFormatter()
        printer.present(animated: true)
    }

    @available(iOS 14.5, *)
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    @available(iOS 14.5, *)
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        downloadTarget = folder.appendingPathComponent((suggestedFilename as NSString).lastPathComponent)
        completionHandler(downloadTarget)
    }

    @available(iOS 14.5, *)
    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloadTarget else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(sheet, animated: true)
    }
}
