// Find the animal in each photo: prints "path x y w h" (0-1, from the top left) of the main subject.
// Uses the Mac's own Vision framework, so no photo leaves this computer. Build: swiftc -O focus.swift -o focus
import Foundation
import Vision
import CoreImage

func box(_ url: URL) -> CGRect? {
  let h = VNImageRequestHandler(url: url)
  if #available(macOS 14.0, *) {
    let m = VNGenerateForegroundInstanceMaskRequest()
    try? h.perform([m])
    if let o = m.results?.first, let buf = try? o.generateScaledMaskForImage(forInstances: o.allInstances, from: h) {
      CVPixelBufferLockBaseAddress(buf, .readOnly); defer { CVPixelBufferUnlockBaseAddress(buf, .readOnly) }
      let w = CVPixelBufferGetWidth(buf), ht = CVPixelBufferGetHeight(buf), row = CVPixelBufferGetBytesPerRow(buf) / 4
      let p = CVPixelBufferGetBaseAddress(buf)!.assumingMemoryBound(to: Float32.self)
      var xs = [Double](repeating: 0, count: w), ys = [Double](repeating: 0, count: ht), sum = 0.0
      for y in stride(from: 0, to: ht, by: 2) { for x in stride(from: 0, to: w, by: 2) { let v = Double(p[y * row + x]); if v > 0.5 { xs[x] += 1; ys[y] += 1; sum += 1 } } }
      // ignore the outer 2% of the mask on each side, so a stray speck does not move the box
      func span(_ a: [Double]) -> (Double, Double) { var c = 0.0, lo = 0, hi = a.count - 1; for (i, v) in a.enumerated() { c += v; if c < sum * 0.02 { lo = i }; if c <= sum * 0.98 { hi = i } }; return (Double(lo) / Double(a.count), Double(hi) / Double(a.count)) }
      if sum * 4 > Double(w * ht) * 0.004 { let (a, b) = span(xs), (c, d) = span(ys); return CGRect(x: a, y: c, width: b - a, height: d - c) }
    }
  }
  let s = VNGenerateAttentionBasedSaliencyImageRequest(); try? h.perform([s])
  guard let r = s.results?.first?.salientObjects?.max(by: { $0.confidence < $1.confidence })?.boundingBox else { return nil }
  return CGRect(x: r.minX, y: 1 - r.maxY, width: r.width, height: r.height)
}
for f in CommandLine.arguments.dropFirst() {
  autoreleasepool { if let b = box(URL(fileURLWithPath: f)) { print(f, String(format: "%.3f %.3f %.3f %.3f", b.minX, b.minY, b.width, b.height)) } else { print(f, "none") } }
}
