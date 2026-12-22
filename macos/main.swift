import Cocoa
import WebKit

final class DartAppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!

    private var saveFileURL: URL {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dartDir = appSupport.appendingPathComponent("Dart", isDirectory: true)
        try? FileManager.default.createDirectory(at: dartDir, withIntermediateDirectories: true)
        return dartDir.appendingPathComponent("save.json")
    }

    private func loadSavedJSONString() -> String {
        guard let data = try? Data(contentsOf: saveFileURL),
              let text = String(data: data, encoding: .utf8) else {
            return ""
        }
        return text
    }

    private func writeSavedJSONString(_ json: String) {
        guard let data = json.data(using: .utf8) else { return }
        try? data.write(to: saveFileURL, options: .atomic)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenuBar()

        let contentRect = NSRect(x: 0, y: 0, width: 1020, height: 840)
        window = NSWindow(
            contentRect: contentRect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Dart"
        window.minSize = NSSize(width: 640, height: 640)
        window.center()
        window.setFrameAutosaveName("DartMainWindow")
        window.collectionBehavior = [.fullScreenPrimary]

        let config = WKWebViewConfiguration()
        let controller = WKUserContentController()
        controller.add(self, name: "dartStorage")

        // Inject persisted save data before page scripts execute (prevents any theme flicker)
        let savedJSON = loadSavedJSONString()
        if !savedJSON.isEmpty,
           let escapedData = try? JSONSerialization.data(withJSONObject: [savedJSON], options: []),
           let escapedArray = String(data: escapedData, encoding: .utf8) {
            let js = "window.__DART_NATIVE_SAVE__ = (\(escapedArray))[0];"
            let script = WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true)
            controller.addUserScript(script)

            if savedJSON.contains("\"theme\":\"dark\"") {
                window.appearance = NSAppearance(named: .darkAqua)
                window.backgroundColor = NSColor(calibratedRed: 0.02, green: 0.03, blue: 0.04, alpha: 1.0)
            } else {
                window.appearance = NSAppearance(named: .aqua)
                window.backgroundColor = NSColor(calibratedRed: 0.945, green: 0.949, blue: 0.957, alpha: 1.0)
            }
        }

        config.userContentController = controller
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")

        window.contentView?.addSubview(webView)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        if let resourceURL = Bundle.main.resourceURL {
            let webDir = resourceURL.appendingPathComponent("web", isDirectory: true)
            let indexURL = webDir.appendingPathComponent("index.html")
            if FileManager.default.fileExists(atPath: indexURL.path) {
                webView.loadFileURL(indexURL, allowingReadAccessTo: webDir)
            } else {
                webView.loadHTMLString("<html><body style='font-family:-apple-system;padding:40px;'><h2>Dart resources not found.</h2></body></html>", baseURL: nil)
            }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    // Receive save JSON from the shared Dart JS engine
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "dartStorage", let json = message.body as? String {
            writeSavedJSONString(json)
            if json.contains("\"theme\":\"dark\"") {
                window.appearance = NSAppearance(named: .darkAqua)
                window.backgroundColor = NSColor(calibratedRed: 0.02, green: 0.03, blue: 0.04, alpha: 1.0)
            } else {
                window.appearance = NSAppearance(named: .aqua)
                window.backgroundColor = NSColor(calibratedRed: 0.945, green: 0.949, blue: 0.957, alpha: 1.0)
            }
        }
    }

    // =========================================================================
    // NATIVE MACOS MENU BAR & KEYBOARD SHORTCUTS
    // =========================================================================
    private func runJS(_ expr: String) {
        webView?.evaluateJavaScript(expr, completionHandler: nil)
    }

    @objc private func menuOpenSettings() { runJS("window.DartApp && window.DartApp.openSettings();") }
    @objc private func menuReturnToMenu() { runJS("window.DartApp && window.DartApp.returnToMenu();") }
    @objc private func menuOpenLevels()   { runJS("window.DartApp && window.DartApp.openLevels();") }
    @objc private func menuUndo()         { runJS("window.DartApp && window.DartApp.undo();") }
    @objc private func menuHint()         { runJS("window.DartApp && window.DartApp.hint();") }
    @objc private func menuRestart()      { runJS("window.DartApp && window.DartApp.restart();") }
    @objc private func menuToggleTheme()  { runJS("window.DartApp && window.DartApp.toggleTheme();") }
    @objc private func menuToggleSound()  { runJS("window.DartApp && window.DartApp.toggleSound();") }
    @objc private func menuZoomIn()       { runJS("window.DartApp && window.DartApp.zoomIn();") }
    @objc private func menuZoomOut()      { runJS("window.DartApp && window.DartApp.zoomOut();") }
    @objc private func menuZoomReset()    { runJS("window.DartApp && window.DartApp.zoomReset();") }

    private func setupMenuBar() {
        let mainMenu = NSMenu()

        // 1. App Menu (Dart)
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenuItem.submenu = appMenu

        appMenu.addItem(withTitle: "About Dart", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        let settingsItem = NSMenuItem(title: "Settings…", action: #selector(menuOpenSettings), keyEquivalent: ",")
        settingsItem.target = self
        appMenu.addItem(settingsItem)
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Hide Dart", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = NSMenuItem(title: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(hideOthers)
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit Dart", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        // 2. Game Menu
        let gameMenuItem = NSMenuItem()
        mainMenu.addItem(gameMenuItem)
        let gameMenu = NSMenu(title: "Game")
        gameMenuItem.submenu = gameMenu

        let backMenu = NSMenuItem(title: "Return to Main Menu", action: #selector(menuReturnToMenu), keyEquivalent: "m")
        backMenu.keyEquivalentModifierMask = [.command, .shift]
        backMenu.target = self
        gameMenu.addItem(backMenu)

        let levelsItem = NSMenuItem(title: "Level Select…", action: #selector(menuOpenLevels), keyEquivalent: "l")
        levelsItem.target = self
        gameMenu.addItem(levelsItem)
        gameMenu.addItem(NSMenuItem.separator())

        let undoItem = NSMenuItem(title: "Undo Move", action: #selector(menuUndo), keyEquivalent: "z")
        undoItem.target = self
        gameMenu.addItem(undoItem)

        let hintItem = NSMenuItem(title: "Show Hint", action: #selector(menuHint), keyEquivalent: "/")
        hintItem.target = self
        gameMenu.addItem(hintItem)

        let restartItem = NSMenuItem(title: "Restart Level", action: #selector(menuRestart), keyEquivalent: "r")
        restartItem.target = self
        gameMenu.addItem(restartItem)

        // 3. View Menu
        let viewMenuItem = NSMenuItem()
        mainMenu.addItem(viewMenuItem)
        let viewMenu = NSMenu(title: "View")
        viewMenuItem.submenu = viewMenu

        let themeItem = NSMenuItem(title: "Toggle Light / Dark Mode", action: #selector(menuToggleTheme), keyEquivalent: "d")
        themeItem.target = self
        viewMenu.addItem(themeItem)

        let soundItem = NSMenuItem(title: "Toggle Sound Effects", action: #selector(menuToggleSound), keyEquivalent: "s")
        soundItem.target = self
        viewMenu.addItem(soundItem)
        viewMenu.addItem(NSMenuItem.separator())

        let zoomIn = NSMenuItem(title: "Zoom In", action: #selector(menuZoomIn), keyEquivalent: "+")
        zoomIn.target = self
        viewMenu.addItem(zoomIn)

        let zoomOut = NSMenuItem(title: "Zoom Out", action: #selector(menuZoomOut), keyEquivalent: "-")
        zoomOut.target = self
        viewMenu.addItem(zoomOut)

        let zoomReset = NSMenuItem(title: "Actual Size", action: #selector(menuZoomReset), keyEquivalent: "0")
        zoomReset.target = self
        viewMenu.addItem(zoomReset)
        viewMenu.addItem(NSMenuItem.separator())

        let fullScreen = NSMenuItem(title: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fullScreen.keyEquivalentModifierMask = [.command, .control]
        viewMenu.addItem(fullScreen)

        // 4. Window Menu
        let winMenuItem = NSMenuItem()
        mainMenu.addItem(winMenuItem)
        let winMenu = NSMenu(title: "Window")
        winMenuItem.submenu = winMenu
        winMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")

        NSApp.mainMenu = mainMenu
        NSApp.windowsMenu = winMenu
    }
}

let app = NSApplication.shared
let delegate = DartAppDelegate()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
