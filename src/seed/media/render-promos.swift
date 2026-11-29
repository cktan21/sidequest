// SideQuest original motion posters, authored locally for this prototype.
// All shapes and animation are authored below; no footage, music, or downloaded
// fonts are used. CoreText draws with the operating system's Helvetica Neue.
// Rebuild from the project root:
//   swiftc -parse-as-library src/seed/media/render-promos.swift -o /tmp/sidequest-render-promos
//   /tmp/sidequest-render-promos public/media/clips
// Add --verify-only after the output directory to inspect without rerendering.
import Foundation
import AVFoundation
import CoreGraphics
import CoreText
import ImageIO
import UniformTypeIdentifiers

private let width = 540
private let height = 810
private let fps: Int32 = 24
private let duration = 7.0

private func color(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(red: CGFloat((hex >> 16) & 255) / 255,
            green: CGFloat((hex >> 8) & 255) / 255,
            blue: CGFloat(hex & 255) / 255, alpha: alpha)
}

private let paper = color(0xFFF8E8)
private let ink = color(0x172A29)
private let cyan = color(0x00ABC1)
private let coral = color(0xF47765)
private let night = color(0x12233F)

private func rect(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat,
                  _ h: CGFloat, _ fill: CGColor, radius: CGFloat = 0) {
    c.setFillColor(fill)
    let r = CGRect(x: x, y: y, width: w, height: h)
    if radius > 0 {
        c.addPath(CGPath(roundedRect: r, cornerWidth: radius, cornerHeight: radius, transform: nil))
        c.fillPath()
    } else { c.fill(r) }
}

private func circle(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ fill: CGColor) {
    c.setFillColor(fill)
    c.fillEllipse(in: CGRect(x: x-r, y: y-r, width: 2*r, height: 2*r))
}

private func line(_ c: CGContext, _ points: [CGPoint], _ stroke: CGColor, _ thickness: CGFloat = 1) {
    guard let first = points.first else { return }
    c.setStrokeColor(stroke)
    c.setLineWidth(thickness)
    c.beginPath()
    c.move(to: first)
    for p in points.dropFirst() { c.addLine(to: p) }
    c.strokePath()
}

private func polygon(_ c: CGContext, _ points: [CGPoint], _ fill: CGColor) {
    guard let first = points.first else { return }
    c.setFillColor(fill)
    c.beginPath()
    c.move(to: first)
    for p in points.dropFirst() { c.addLine(to: p) }
    c.closePath()
    c.fillPath()
}

private func text(_ c: CGContext, _ value: String, _ x: CGFloat, _ y: CGFloat,
                  _ size: CGFloat, _ fill: CGColor, bold: Bool = false,
                  tracking: CGFloat = 0) {
    let font = CTFontCreateWithName((bold ? "HelveticaNeue-Bold" : "HelveticaNeue") as CFString, size, nil)
    let attributed = NSAttributedString(string: value, attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String): fill,
        NSAttributedString.Key(kCTKernAttributeName as String): tracking,
    ])
    c.saveGState()
    c.translateBy(x: x, y: y + CTFontGetAscent(font))
    c.scaleBy(x: 1, y: -1)
    c.textMatrix = .identity
    c.textPosition = .zero
    CTLineDraw(CTLineCreateWithAttributedString(attributed), c)
    c.restoreGState()
}

private func registration(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ fill: CGColor) {
    line(c, [CGPoint(x: x-8, y: y), CGPoint(x: x+8, y: y)], fill)
    line(c, [CGPoint(x: x, y: y-8), CGPoint(x: x, y: y+8)], fill)
    c.setStrokeColor(fill)
    c.strokeEllipse(in: CGRect(x: x-4, y: y-4, width: 8, height: 8))
}

// Deterministic fine marks evoke a printed sheet without using image textures.
private func grain(_ c: CGContext, _ fill: CGColor) {
    var state: UInt64 = 0x5155455354
    for _ in 0..<850 {
        state = state &* 6364136223846793005 &+ 1
        let x = CGFloat((state >> 32) % UInt64(width))
        state = state &* 6364136223846793005 &+ 1
        let y = CGFloat((state >> 32) % UInt64(height))
        rect(c, x, y, 1.1, 1.1, fill)
    }
}

private func roller(_ c: CGContext, x: CGFloat, y: CGFloat, angle: CGFloat,
                    fill: CGColor, phase: CGFloat) {
    c.saveGState()
    c.translateBy(x: x, y: y)
    c.rotate(by: angle)
    c.setBlendMode(.multiply)
    rect(c, -167, -43, 334, 86, fill, radius: 34)
    // The moving seam and print bars communicate rolling without flashing.
    c.saveGState()
    c.addPath(CGPath(roundedRect: CGRect(x: -167, y: -43, width: 334, height: 86),
                     cornerWidth: 34, cornerHeight: 34, transform: nil))
    c.clip()
    for i in -5...5 {
        let yy = CGFloat(i)*25 + phase
        line(c, [CGPoint(x: -167, y: yy), CGPoint(x: 167, y: yy)], color(0xFFF8E8, 0.30), 2)
    }
    c.restoreGState()
    c.setBlendMode(.normal)
    c.setStrokeColor(ink)
    c.setLineWidth(2)
    c.strokeEllipse(in: CGRect(x: -161, y: -36, width: 28, height: 72))
    c.strokeEllipse(in: CGRect(x: 133, y: -36, width: 28, height: 72))
    line(c, [CGPoint(x: -169, y: 0), CGPoint(x: -182, y: 0),
             CGPoint(x: -182, y: 66), CGPoint(x: 0, y: 66),
             CGPoint(x: 0, y: 91)], ink, 4)
    rect(c, -13, 89, 26, 54, ink, radius: 10)
    c.restoreGState()
}

private func drawRiso(_ c: CGContext, _ time: Double) {
    let phase = CGFloat(time / duration * 2 * .pi)
    rect(c, 0, 0, 540, 810, paper)
    text(c, "SIDEQUEST", 35, 29, 14, ink, bold: true, tracking: 2)
    text(c, "PAPER ROOM", 351, 29, 13, ink, tracking: 1.3)
    line(c, [CGPoint(x: 35, y: 63), CGPoint(x: 505, y: 63)], ink, 1.5)

    // A registration dial rotates slowly, like a print drum.
    c.saveGState()
    c.translateBy(x: 445, y: 149)
    c.rotate(by: phase * 0.5)
    c.setStrokeColor(coral)
    c.setLineWidth(16)
    c.strokeEllipse(in: CGRect(x: -51, y: -51, width: 102, height: 102))
    line(c, [CGPoint(x: -65, y: 0), CGPoint(x: 65, y: 0)], ink, 2)
    line(c, [CGPoint(x: 0, y: -65), CGPoint(x: 0, y: 65)], ink, 2)
    c.restoreGState()

    text(c, "RISO", 30, 81, 111, ink, bold: true, tracking: -5)
    text(c, "after", 35, 186, 85, ink, bold: true, tracking: -4)
    text(c, "hours", 34, 262, 85, ink, bold: true, tracking: -4)

    // Offset swatches remain visibly cyan and coral; multiply creates their overlap.
    c.saveGState()
    c.setBlendMode(.multiply)
    c.translateBy(x: 272, y: 470)
    c.rotate(by: -0.18)
    rect(c, -126 + 8*sin(phase), -88, 224, 202, color(0x00ABC1, 0.32))
    c.rotate(by: 0.40)
    rect(c, -107, -66 + 8*cos(phase), 225, 201, color(0xF47765, 0.33))
    c.restoreGState()
    roller(c, x: 231 + 13*sin(phase), y: 414, angle: -0.16 + 0.025*cos(phase),
           fill: cyan, phase: 12*sin(phase))
    roller(c, x: 319 - 12*sin(phase), y: 518, angle: 0.19 - 0.02*cos(phase),
           fill: coral, phase: 12*cos(phase))
    registration(c, 31, 373, ink)
    registration(c, 508, 645, ink)

    line(c, [CGPoint(x: 35, y: 686), CGPoint(x: 505, y: 686)], ink, 1.5)
    text(c, "THU 12 NOV", 35, 701, 26, ink, bold: true, tracking: 0.3)
    text(c, "18:00–20:00 SGT", 35, 738, 23, ink)
    text(c, "PAPER ROOM", 342, 749, 17, ink, bold: true, tracking: 0.3)
    grain(c, color(0x172A29, 0.045))
}

private func point(_ r: CGFloat, _ a: CGFloat) -> CGPoint {
    CGPoint(x: r*cos(a), y: r*sin(a))
}

private func drawRooftop(_ c: CGContext, _ time: Double) {
    let phase = CGFloat(time / duration * 2 * .pi)
    rect(c, 0, 0, 540, 810, night)
    text(c, "SIDEQUEST", 35, 29, 14, paper, bold: true, tracking: 2)
    text(c, "PAPER ROOM", 351, 29, 13, paper, tracking: 1.3)
    line(c, [CGPoint(x: 35, y: 63), CGPoint(x: 505, y: 63)], color(0xFFF8E8, 0.7), 1.5)
    text(c, "ROOF /", 31, 96, 93, paper, bold: true, tracking: -4)
    text(c, "FRAME", 31, 188, 98, paper, bold: true, tracking: -4)
    circle(c, 461, 308, 22, coral)
    // Moon-cut and sparse authored star marks are part of the poster, not footage.
    circle(c, 468, 299, 20, night)
    for p in [(70.0,318.0), (389.0,338.0), (493.0,382.0), (133.0,350.0)] {
        registration(c, CGFloat(p.0), CGFloat(p.1), color(0xFFF8E8, 0.65))
    }

    // A slowly travelling light cone leads into the rotating six-blade aperture.
    let shift = 15*sin(phase)
    polygon(c, [CGPoint(x: -10, y: 484), CGPoint(x: 540, y: 343+shift),
                CGPoint(x: 540, y: 626+shift)], color(0xFFF8E8, 0.075))
    polygon(c, [CGPoint(x: -10, y: 484), CGPoint(x: 540, y: 414+shift),
                CGPoint(x: 540, y: 560+shift)], color(0xFFF8E8, 0.055))

    c.saveGState()
    c.translateBy(x: 289, y: 490)
    c.rotate(by: -0.12 + 0.14*sin(phase))
    let bladeColors: [CGColor] = [paper, color(0xC8D9D5), color(0xFFF8E8),
                                 color(0x91B2B7), color(0xE5EBDD), color(0xA8C0C1)]
    for i in 0..<6 {
        let a = CGFloat(i) * .pi / 3
        let vertices = [point(153, a), point(153, a + .pi/3),
                        point(61, a + .pi*0.82), point(61, a + .pi/2)]
        polygon(c, vertices, bladeColors[i])
        line(c, [vertices[0], vertices[3]], night, 2)
    }
    polygon(c, (0..<6).map { point(57, CGFloat($0)*(.pi/3) + .pi/6) }, night)
    c.setStrokeColor(color(0xFFF8E8, 0.75))
    c.setLineWidth(1.5)
    c.strokeEllipse(in: CGRect(x: -163, y: -163, width: 326, height: 326))
    c.restoreGState()

    // Film perforations and the low roof silhouette anchor the event-specific art.
    rect(c, 30, 385, 31, 252, paper)
    for i in 0..<9 {
        rect(c, 39, CGFloat(394+i*27), 13, 15, night, radius: 2)
    }
    polygon(c, [CGPoint(x: 0,y: 662), CGPoint(x: 0,y: 640),
                CGPoint(x: 110,y: 640), CGPoint(x: 110,y: 628),
                CGPoint(x: 176,y: 628), CGPoint(x: 176,y: 643),
                CGPoint(x: 353,y: 643), CGPoint(x: 353,y: 625),
                CGPoint(x: 476,y: 625), CGPoint(x: 476,y: 645),
                CGPoint(x: 540,y: 645), CGPoint(x: 540,y: 662)], color(0x08162E))
    line(c, [CGPoint(x: 35, y: 686), CGPoint(x: 505, y: 686)], color(0xFFF8E8, 0.75), 1.5)
    text(c, "FRI 13 NOV", 35, 701, 26, paper, bold: true, tracking: 0.3)
    text(c, "19:00–21:00 SGT", 35, 738, 23, paper)
    text(c, "PAPER ROOM", 342, 749, 17, paper, bold: true, tracking: 0.3)
    grain(c, color(0xFFF8E8, 0.055))
}

private enum PromoError: Error {
    case writer(String), pixelBuffer, graphicsContext, imageDestination
}

private func render(_ name: String, into directory: URL,
                    draw: (CGContext, Double) -> Void) async throws {
    let output = directory.appendingPathComponent(name + ".mp4")
    if FileManager.default.fileExists(atPath: output.path) { try FileManager.default.removeItem(at: output) }
    let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true
    let settings: [String: Any] = [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: 1_600_000,
            AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
            AVVideoExpectedSourceFrameRateKey: fps,
            AVVideoMaxKeyFrameIntervalKey: fps * 2,
        ],
    ]
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
    input.expectsMediaDataInRealTime = false
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferCGImageCompatibilityKey as String: true,
        kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
    ])
    guard writer.canAdd(input) else { throw PromoError.writer("Video input rejected") }
    writer.add(input)
    guard writer.startWriting() else { throw PromoError.writer(writer.error?.localizedDescription ?? "Cannot start") }
    writer.startSession(atSourceTime: .zero)
    let frameCount = Int(duration * Double(fps))
    for frame in 0..<frameCount {
        while !input.isReadyForMoreMediaData {
            if writer.status == .failed { throw PromoError.writer(writer.error?.localizedDescription ?? "Encoding failed") }
            try await Task.sleep(nanoseconds: 2_000_000)
        }
        var buffer: CVPixelBuffer?
        guard let pool = adaptor.pixelBufferPool,
              CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &buffer) == kCVReturnSuccess,
              let buffer else { throw PromoError.pixelBuffer }
        CVPixelBufferLockBaseAddress(buffer, [])
        guard let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height,
                                      bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
                                      space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue) else {
            CVPixelBufferUnlockBaseAddress(buffer, [])
            throw PromoError.graphicsContext
        }
        context.translateBy(x: 0, y: CGFloat(height))
        context.scaleBy(x: 1, y: -1)
        draw(context, Double(frame)/Double(fps))
        CVPixelBufferUnlockBaseAddress(buffer, [])
        guard adaptor.append(buffer, withPresentationTime: CMTime(value: Int64(frame), timescale: fps)) else {
            throw PromoError.writer(writer.error?.localizedDescription ?? "Cannot append frame")
        }
    }
    input.markAsFinished()
    writer.endSession(atSourceTime: CMTime(seconds: duration, preferredTimescale: fps))
    await writer.finishWriting()
    guard writer.status == .completed else { throw PromoError.writer(writer.error?.localizedDescription ?? "Cannot finish") }
}

private func fourCC(_ value: FourCharCode) -> String {
    String(bytes: [UInt8((value >> 24) & 255), UInt8((value >> 16) & 255),
                   UInt8((value >> 8) & 255), UInt8(value & 255)], encoding: .ascii) ?? "unknown"
}

private func inspect(_ name: String, in directory: URL) async throws -> [String: Any] {
    let url = directory.appendingPathComponent(name + ".mp4")
    let asset = AVURLAsset(url: url)
    let tracks = try await asset.loadTracks(withMediaType: .video)
    guard let track = tracks.first else { throw PromoError.writer("No video track in \(name)") }
    let size = try await track.load(.naturalSize)
    let frameRate = try await track.load(.nominalFrameRate)
    let formats = try await track.load(.formatDescriptions)
    let seconds = try await asset.load(.duration).seconds
    let audio = try await asset.loadTracks(withMediaType: .audio)
    let previewDirectory = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("sidequest-promo-previews")
    try FileManager.default.createDirectory(at: previewDirectory, withIntermediateDirectories: true)
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    generator.requestedTimeToleranceBefore = .zero
    generator.requestedTimeToleranceAfter = .zero
    var previewPaths: [String] = []
    for second in [0.0, 3.5, 6.5] {
        let result = try await generator.image(at: CMTime(seconds: second, preferredTimescale: fps))
        let preview = previewDirectory.appendingPathComponent("\(name)-\(second)s.png")
        guard let destination = CGImageDestinationCreateWithURL(preview as CFURL, UTType.png.identifier as CFString, 1, nil) else {
            throw PromoError.imageDestination
        }
        CGImageDestinationAddImage(destination, result.image, nil)
        guard CGImageDestinationFinalize(destination) else { throw PromoError.imageDestination }
        previewPaths.append(preview.path)
    }
    let attributes = try FileManager.default.attributesOfItem(atPath: url.path)
    return ["path": url.path, "width": Int(size.width), "height": Int(size.height),
            "durationSeconds": seconds, "framesPerSecond": frameRate,
            "codecs": formats.map { fourCC(CMFormatDescriptionGetMediaSubType($0)) },
            "audioTracks": audio.count, "bytes": attributes[.size] ?? 0,
            "extractedFrames": previewPaths]
}

@main
struct RenderPromos {
    static func main() async throws {
        let path = CommandLine.arguments.dropFirst().first ?? "public/media/clips"
        let directory = URL(fileURLWithPath: path, isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        if !CommandLine.arguments.contains("--verify-only") {
            try await render("riso-night", into: directory, draw: drawRiso)
            try await render("rooftop-film", into: directory, draw: drawRooftop)
            let captions = [
                "riso-night": "Riso after hours.\nThu 12 Nov, 18:00–20:00 SGT. Paper Room.",
                "rooftop-film": "Roof / frame.\nFri 13 Nov, 19:00–21:00 SGT. Paper Room.",
            ]
            for (name, caption) in captions {
                let vtt = "WEBVTT\n\n00:00.000 --> 00:07.000 line:66%\n\(caption)\n"
                try vtt.write(to: directory.appendingPathComponent(name + ".vtt"), atomically: true, encoding: .utf8)
            }
        }
        var verification: [[String: Any]] = []
        for name in ["riso-night", "rooftop-film"] {
            verification.append(try await inspect(name, in: directory))
        }
        let data = try JSONSerialization.data(withJSONObject: verification, options: [.prettyPrinted, .sortedKeys])
        print(String(decoding: data, as: UTF8.self))
    }
}
