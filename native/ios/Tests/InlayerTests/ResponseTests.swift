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
