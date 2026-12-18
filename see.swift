// Nhìn nội dung ảnh bằng Vision của macOS: nhãn vật thể + chữ in trên ảnh. Mỗi ảnh in 1 dòng JSON.
import Foundation
import Vision
import AppKit
for p in CommandLine.arguments.dropFirst() {
  guard let img = NSImage(contentsOfFile: p), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("{}"); continue }
  let cls = VNClassifyImageRequest()
  let ocr = VNRecognizeTextRequest()
  ocr.recognitionLevel = .accurate
  ocr.recognitionLanguages = ["vi-VT", "en-US"]
  let h = VNImageRequestHandler(cgImage: cg)
  try? h.perform([cls])
  try? h.perform([ocr])
  let labels = (cls.results ?? []).filter { $0.confidence > 0.25 }.prefix(8).map { $0.identifier }
  let text = (ocr.results ?? []).compactMap { $0.topCandidates(1).first?.string }.prefix(40)
  let data = try! JSONSerialization.data(withJSONObject: ["labels": Array(labels), "text": Array(text)])
  print(String(data: data, encoding: .utf8)!)
}
