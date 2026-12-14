// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "ClaudeSentinelIlha",
    platforms: [.macOS(.v13)],
    targets: [
        .executableTarget(name: "ClaudeSentinelIlha", path: "Sources")
    ]
)
