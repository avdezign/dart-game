import Cocoa
import CoreGraphics

// Generates a crisp 1024x1024 macOS app icon for Dart showcasing
// tactile 3D bevelled Open Chevron winding arrows on a soft dot-grid squircle.

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: swift generate_icon.swift <output_png_path>\n", stderr)
    exit(1)
}

let outPath = CommandLine.arguments[1]
let size = 1024
let cs = CGColorSpaceCreateDeviceRGB()

guard let ctx = CGContext(
    data: nil,
    width: size,
    height: size,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: cs,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else {
    fputs("Failed to create CGContext\n", stderr)
    exit(1)
}

let s = CGFloat(size)
// Flip to top-left origin for intuitive layout
ctx.translateBy(x: 0, y: s)
ctx.scaleBy(x: 1, y: -1)

// Outer macOS icon canvas margin (~10% inset for Apple HIG squircle sizing)
let inset: CGFloat = 92
let iconRect = CGRect(x: inset, y: inset, width: s - inset * 2, height: s - inset * 2)
let cornerR: CGFloat = 188

// Soft drop shadow behind icon tile
ctx.saveGState()
ctx.setShadow(offset: CGSize(width: 0, height: -20), blur: 36, color: CGColor(red: 0.04, green: 0.06, blue: 0.12, alpha: 0.34))
let bgPath = CGPath(roundedRect: iconRect, cornerWidth: cornerR, cornerHeight: cornerR, transform: nil)
ctx.addPath(bgPath)
ctx.setFillColor(CGColor(red: 0.05, green: 0.07, blue: 0.12, alpha: 1.0))
ctx.fillPath()
ctx.restoreGState()

// Clip to squircle for glossy obsidian + subtle dot surface
ctx.saveGState()
ctx.addPath(bgPath)
ctx.clip()

let gradColors = [
    CGColor(red: 0.075, green: 0.105, blue: 0.175, alpha: 1.0),
    CGColor(red: 0.035, green: 0.047, blue: 0.082, alpha: 1.0)
] as CFArray
if let grad = CGGradient(colorsSpace: cs, colors: gradColors, locations: [0.0, 1.0]) {
    ctx.drawLinearGradient(grad, start: CGPoint(x: s/2, y: inset), end: CGPoint(x: s/2, y: s - inset), options: [])
}

// Subtle Soft Small Dots grid inside icon
ctx.setFillColor(CGColor(red: 0.58, green: 0.66, blue: 0.82, alpha: 0.24))
for r in 0..<5 {
    for c in 0..<5 {
        let cx = inset + 120 + CGFloat(c) * 150
        let cy = inset + 120 + CGFloat(r) * 150
        ctx.fillEllipse(in: CGRect(x: cx - 7, y: cy - 7, width: 14, height: 14))
    }
}

// Helper to draw a 3D tactile Open Chevron arrow
func drawArrow(
    pts: [CGPoint],
    dir: CGPoint,
    shaftW: CGFloat,
    headLen: CGFloat,
    headHalfW: CGFloat,
    mainColor: CGColor,
    sideColor: CGColor,
    glowColor: CGColor
) {
    func drawLayer(color: CGColor, dy: CGFloat, alpha: CGFloat = 1.0) {
        ctx.saveGState()
        ctx.setAlpha(alpha)
        ctx.translateBy(x: 0, y: dy)

        // Shaft
        ctx.beginPath()
        ctx.move(to: pts[0])
        for i in 1..<pts.count { ctx.addLine(to: pts[i]) }
        ctx.setStrokeColor(color)
        ctx.setLineWidth(shaftW)
        ctx.setLineCap(.butt)
        ctx.setLineJoin(.round)
        ctx.strokePath()

        // Rounded tail cap
        ctx.setFillColor(color)
        ctx.fillEllipse(in: CGRect(x: pts[0].x - shaftW/2, y: pts[0].y - shaftW/2, width: shaftW, height: shaftW))

        // Crisp Open Chevron arrowhead
        let last = pts[pts.count - 1]
        let ang = atan2(dir.y, dir.x)
        let tipX = last.x + cos(ang) * (headLen * 0.48)
        let tipY = last.y + sin(ang) * (headLen * 0.48)

        ctx.saveGState()
        ctx.translateBy(x: tipX, y: tipY)
        ctx.rotate(by: ang)
        ctx.beginPath()
        ctx.move(to: CGPoint(x: 0, y: 0))
        ctx.addLine(to: CGPoint(x: -headLen * 0.92, y: -headHalfW))
        ctx.addLine(to: CGPoint(x: -headLen * 1.12, y: -headHalfW * 0.78))
        ctx.addLine(to: CGPoint(x: -headLen * 0.50, y: 0))
        ctx.addLine(to: CGPoint(x: -headLen * 1.12, y: headHalfW * 0.78))
        ctx.addLine(to: CGPoint(x: -headLen * 0.92, y: headHalfW))
        ctx.closePath()
        ctx.setFillColor(color)
        ctx.fillPath()
        ctx.restoreGState()

        ctx.restoreGState()
    }

    // Outer luminous glow
    ctx.saveGState()
    ctx.setShadow(offset: .zero, blur: 36, color: glowColor)
    drawLayer(color: mainColor, dy: 4, alpha: 0.65)
    ctx.restoreGState()

    // Grounded drop shadow
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -14), blur: 24, color: CGColor(red: 0, green: 0, blue: 0, alpha: 0.72))
    drawLayer(color: CGColor(red: 0, green: 0, blue: 0, alpha: 0.65), dy: 26, alpha: 0.65)
    ctx.restoreGState()

    // 3D bevel extrusion steps
    for step in stride(from: 18, through: 3, by: -3) {
        drawLayer(color: sideColor, dy: CGFloat(step), alpha: 1.0)
    }

    // Glossy main face
    drawLayer(color: mainColor, dy: 0, alpha: 1.0)

    // Upper-edge specular sheen
    ctx.saveGState()
    ctx.beginPath()
    ctx.move(to: CGPoint(x: pts[0].x, y: pts[0].y - shaftW * 0.22))
    for i in 1..<pts.count {
        ctx.addLine(to: CGPoint(x: pts[i].x, y: pts[i].y - shaftW * 0.22))
    }
    ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.58))
    ctx.setLineWidth(shaftW * 0.18)
    ctx.setLineCap(.round)
    ctx.setLineJoin(.round)
    ctx.strokePath()
    ctx.restoreGState()
}

// Primary Hero L-bend Arrow (Electric Cyan — pointing right)
drawArrow(
    pts: [CGPoint(x: 270, y: 690), CGPoint(x: 270, y: 360), CGPoint(x: 685, y: 360)],
    dir: CGPoint(x: 1, y: 0),
    shaftW: 86,
    headLen: 162,
    headHalfW: 102,
    mainColor: CGColor(red: 0.235, green: 0.910, blue: 1.0, alpha: 1.0),
    sideColor: CGColor(red: 0.071, green: 0.553, blue: 0.639, alpha: 1.0),
    glowColor: CGColor(red: 0.235, green: 0.910, blue: 1.0, alpha: 0.45)
)

// Secondary Interlocking Coral Arrow (pointing down)
drawArrow(
    pts: [CGPoint(x: 470, y: 540), CGPoint(x: 670, y: 540), CGPoint(x: 670, y: 685)],
    dir: CGPoint(x: 0, y: 1),
    shaftW: 78,
    headLen: 146,
    headHalfW: 92,
    mainColor: CGColor(red: 1.0, green: 0.420, blue: 0.506, alpha: 1.0),
    sideColor: CGColor(red: 0.651, green: 0.176, blue: 0.259, alpha: 1.0),
    glowColor: CGColor(red: 1.0, green: 0.420, blue: 0.506, alpha: 0.42)
)

// Subtle inner rim highlight on squircle
ctx.addPath(bgPath)
ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.14))
ctx.setLineWidth(6)
ctx.strokePath()
ctx.restoreGState()

guard let image = ctx.makeImage() else {
    fputs("Failed to make CGImage\n", stderr)
    exit(1)
}

let rep = NSBitmapImageRep(cgImage: image)
guard let pngData = rep.representation(using: .png, properties: [:]) else {
    fputs("Failed to encode PNG\n", stderr)
    exit(1)
}

try pngData.write(to: URL(fileURLWithPath: outPath))
print("Generated icon PNG at \(outPath)")
