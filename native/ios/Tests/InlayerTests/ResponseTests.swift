import Foundation
import XCTest

@testable import Inlayer

/// Runs InlayerResponse against the shared fixture in `spec/fixtures/responses.json`, like the Kotlin ports.
final class ResponseTests: XCTestCase {
  struct Fixture: Decodable {
    struct Case: Decodable {
      let path: String
      let status: Int
      let headers: [String: String]
      let absent: [String]
      let body: String
    }

    let files: [String: String]
    let table: RouteTable
    let cases: [Case]
  }

  func testFixtures() throws {
    let url = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().appendingPathComponent("../../../../spec/fixtures/responses.json")
    let fixture = try JSONDecoder().decode(Fixture.self, from: Data(contentsOf: url))
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: root) }
    for (path, text) in fixture.files {
      let file = root.appendingPathComponent(String(path.dropFirst()))
      try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
      try Data(text.utf8).write(to: file)
    }

    for test in fixture.cases {
      let got = InlayerResponse.make(path: test.path, table: fixture.table, files: .directory(root))
      XCTAssertEqual(got.status, test.status, test.path)
      for (name, value) in test.headers { XCTAssertEqual(got.headers[name], value, "\(test.path) \(name)") }
      for name in test.absent { XCTAssertNil(got.headers[name], "\(test.path) \(name)") }
      XCTAssertEqual(String(data: got.body, encoding: .utf8), test.body, test.path)
    }
  }
}

/// Byte ranges, which WebKit's media loader asks for when it plays and seeks a video.
final class RangeTests: XCTestCase {
  private let body = Data("0123456789".utf8)

  private func slice(_ range: String?) -> (status: Int, headers: [String: String], body: String) {
    let got = InlayerResponse.slice(range, headers: [:], body: body)
    return (got.status, got.headers, String(data: got.body, encoding: .utf8)!)
  }

  func testRanges() {
    XCTAssertEqual(slice(nil).status, 200)
    XCTAssertEqual(slice(nil).body, "0123456789")
    XCTAssertEqual(slice("bytes=2-4").body, "234")
    XCTAssertEqual(slice("bytes=2-4").status, 206)
    XCTAssertEqual(slice("bytes=2-4").headers["Content-Range"], "bytes 2-4/10")
    XCTAssertEqual(slice("bytes=7-").body, "789")
    XCTAssertEqual(slice("bytes=-3").body, "789")
    XCTAssertEqual(slice("bytes=8-99").headers["Content-Range"], "bytes 8-9/10")
    XCTAssertEqual(slice("bytes=0-0").body, "0")
  }

  func testBadRanges() {
    XCTAssertEqual(slice("bytes=10-").status, 416)
    XCTAssertEqual(slice("bytes=10-").headers["Content-Range"], "bytes */10")
    XCTAssertEqual(slice("bytes=5-2").status, 416)
    XCTAssertEqual(slice("bytes=0-1,3-4").status, 200)
    XCTAssertEqual(slice("items=0-1").status, 200)
    XCTAssertEqual(slice("bytes=-").status, 200)
  }
}
