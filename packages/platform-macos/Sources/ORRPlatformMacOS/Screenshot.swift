import AppKit
import ScreenCaptureKit

enum ScreenshotError: String, Error {
    case permissionRequired, displayUnavailable, invalidDestination, encodingFailed
}

func captureScreen(display: Int, destination: String) async throws {
    guard CGPreflightScreenCaptureAccess() else { throw ScreenshotError.permissionRequired }
    let url = URL(fileURLWithPath: destination)
    guard destination.hasPrefix("/"), url.pathExtension == "png" else {
        throw ScreenshotError.invalidDestination
    }
    let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
    let mainID = CGMainDisplayID()
    let displays = content.displays.filter { $0.displayID == mainID }
        + content.displays.filter { $0.displayID != mainID }.sorted { $0.displayID < $1.displayID }
    guard display > 0, display <= displays.count else { throw ScreenshotError.displayUnavailable }
    let screen = displays[display - 1]
    let filter = SCContentFilter(display: screen, excludingWindows: [])
    let config = SCStreamConfiguration()
    config.width = Int(filter.contentRect.width * CGFloat(filter.pointPixelScale))
    config.height = Int(filter.contentRect.height * CGFloat(filter.pointPixelScale))
    config.showsCursor = false
    let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: config)
    guard let data = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
    else { throw ScreenshotError.encodingFailed }
    try data.write(to: url, options: .withoutOverwriting)
}
