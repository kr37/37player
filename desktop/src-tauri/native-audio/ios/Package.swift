// swift-tools-version:5.3
import PackageDescription

let package = Package(
    name: "tauri-plugin-p37-native-audio",
    platforms: [
        .macOS(.v10_13),
        .iOS(.v13),
    ],
    products: [
        .library(name: "tauri-plugin-p37-native-audio", type: .static, targets: ["tauri-plugin-p37-native-audio"]),
    ],
    dependencies: [
        .package(name: "Tauri", path: "../.tauri/tauri-api"),
    ],
    targets: [
        .target(
            name: "tauri-plugin-p37-native-audio",
            dependencies: [.byName(name: "Tauri")],
            path: "Sources"),
    ]
)
