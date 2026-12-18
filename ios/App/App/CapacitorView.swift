import Foundation
import SwiftUI
import UIKit
import Capacitor

@objc(SensitiveClipboardPlugin)
public class SensitiveClipboardPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SensitiveClipboardPlugin"
    public let jsName = "SensitiveClipboard"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "copy", returnType: CAPPluginReturnPromise)
    ]

    @objc public func copy(_ call: CAPPluginCall) {
        guard let text = call.getString("text") else {
            call.reject("Missing clipboard text.")
            return
        }
        let rawSeconds = call.getInt("clearAfterSeconds") ?? 0
        let clearSeconds = max(0, min(300, rawSeconds))

        var options: [UIPasteboard.OptionsKey: Any] = [
            .localOnly: true
        ]
        if clearSeconds > 0 {
            options[.expirationDate] = Date().addingTimeInterval(TimeInterval(clearSeconds))
        }

        DispatchQueue.main.async {
            UIPasteboard.general.setItems([[UIPasteboard.typeAutomatic: text]], options: options)
            call.resolve([
                "copied": true,
                "sensitiveMasked": true,
                "clearAfterSeconds": clearSeconds
            ])
        }
    }
}

public class NisVoiceBridgeViewController: CAPBridgeViewController {
    public override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SensitiveClipboardPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        NisVoiceBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
