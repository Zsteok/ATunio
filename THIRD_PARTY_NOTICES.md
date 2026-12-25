# 第三方说明 · Third-party notices

## Gradle Wrapper

项目包含 Gradle 8.11.1 的启动脚本和 Wrapper JAR，保留原始许可和声明

The Gradle 8.11.1 wrapper scripts and JAR are distributed under the [Apache License 2.0](docs/licenses/Apache-2.0.txt) with the [Gradle notices](docs/licenses/Gradle-NOTICE.txt)

- [Gradle source and license](https://github.com/gradle/gradle/tree/v8.11.1)
- [Wrapper verification](https://docs.gradle.org/8.11.1/userguide/gradle_wrapper.html#sec:verification)
- [Wrapper JAR checksum](https://services.gradle.org/distributions/gradle-8.11.1-wrapper.jar.sha256)

## 开发依赖 · Development dependencies

以下工具仅用于构建和测试，不打包进 APK

These dependencies run during development and testing and are excluded from the APK

- [Android Gradle Plugin](https://developer.android.com/build/releases/gradle-plugin)
- [JUnit 4](https://github.com/junit-team/junit4/blob/main/LICENSE-junit.txt)
- [Playwright](https://github.com/microsoft/playwright/blob/main/LICENSE)
- [pngjs](https://github.com/pngjs/pngjs/blob/main/LICENSE)

## 交互参考 · Interaction references

ATunio 的底栏尺寸、边缘折射曲线和选中镜片的形变参考了 Telegram iOS 的下列实现，应用使用本地 JavaScript、SVG 和 CSS 绘制，不打包 Telegram 的 Swift 源文件或资源

The bottom bar geometry, optical falloff and drag response were informed by the following Telegram iOS sources at revision `4334a02`

ATunio renders its interface in Android WebView using local JavaScript, SVG and CSS

The repository distributes no Telegram Swift source files or Telegram artwork and has no affiliation with Telegram or Apple

- [Tab bar layout](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/submodules/TelegramUI/Components/TabBarLayout/Sources/TabBarItemsLayout.swift)
- [Lens movement](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/submodules/TelegramUI/Components/LiquidLens/Sources/LiquidLensView.swift) and [deformation](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/submodules/TelegramUI/Components/LiquidLens/Sources/LiquidLensFlex.swift)
- [Legacy glass appearance](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/submodules/TelegramUI/Components/GlassBackgroundComponent/Sources/LegacyGlassView.swift) and [mesh geometry](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/submodules/TelegramUI/Components/MeshTransform/Sources/GenerateMesh.swift)

The ATunio icon and landscape were carried forward from the original ATunio project

Carrier names identify optional presets and belong to their respective owners
