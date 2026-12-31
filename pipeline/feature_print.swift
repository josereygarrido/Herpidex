// Describe each photo as a list of numbers, so similar views can be found. Prints "path n1 n2 ..." with the Mac's own Vision framework; no photo leaves this computer.
// Build: swiftc -O feature_print.swift -o feature_print      Use: feature_print < list_of_paths > out.f32 (one float32 row per path; a row of zeros where a photo cannot be read)
import Foundation
import Vision
let paths = AnySequence { AnyIterator { readLine() } }.map { $0 }
var rows = [[Float]](repeating: [], count: paths.count); let lock = NSLock()
let q = OperationQueue(); q.maxConcurrentOperationCount = 4
for (i, p) in paths.enumerated() { q.addOperation { autoreleasepool {
  let r = VNGenerateImageFeaturePrintRequest(); r.imageCropAndScaleOption = .scaleFill
  try? VNImageRequestHandler(url: URL(fileURLWithPath: p)).perform([r])
  if let o = r.results?.first { let v = o.data.withUnsafeBytes { Array($0.bindMemory(to: Float.self)) }; lock.lock(); rows[i] = v; lock.unlock() }
} } }
q.waitUntilAllOperationsAreFinished()
let d = rows.map(\.count).max() ?? 0; FileHandle.standardError.write("rows \(rows.count) numbers \(d)\n".data(using: .utf8)!)
for r in rows { let v = r.isEmpty ? [Float](repeating: 0, count: d) : r; v.withUnsafeBytes { FileHandle.standardOutput.write(Data($0)) } }
