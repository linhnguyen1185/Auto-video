import Foundation
import Vision
import AppKit
for p in CommandLine.arguments.dropFirst() {
  guard let img = NSImage(contentsOfFile: p), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("null"); continue }
  let r = VNDetectFaceRectanglesRequest()
  try? VNImageRequestHandler(cgImage: cg).perform([r])
  let faces = (r.results ?? []).map { f -> String in
    let b = f.boundingBox
    return String(format: "[%.4f,%.4f,%.4f,%.4f]", b.minX, 1 - b.maxY, b.width, b.height) }
  print("[" + faces.joined(separator: ",") + "]")
}
