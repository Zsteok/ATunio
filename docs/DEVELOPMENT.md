# 开发与验证 · Development and verification

[简体中文](../README.md) · [English](../README.en.md)

## 代码结构 · Project layout

| 文件 · File | 职责 | Responsibility |
| --- | --- | --- |
| [Main.java](../app/src/main/java/app/atunio/mobile/Main.java) | 本地网页容器、键盘与系统栏、权限和文件选择器 | Offline WebView, insets, permissions and document picker |
| [Reminder.java](../app/src/main/java/app/atunio/mobile/Reminder.java) | 本地提醒调度和通知点击 | Inexact alarms and notification routing |
| [ReminderTime.java](../app/src/main/java/app/atunio/mobile/ReminderTime.java) | 时区、夏令时和每日去重 | Local time, daylight saving and daily delivery checks |
| [DocumentCodec.java](../app/src/main/java/app/atunio/mobile/DocumentCodec.java) | UTF-8 文件读写和导入大小限制 | UTF-8 I/O and import size limit |
| [app.js](../app/src/main/assets/app.js) · [views.js](../app/src/main/assets/views.js) | 状态、操作、日历、记录、搜索和时间选择 | State, navigation, calendar, history, search and time picker |
| [page-touch.js](../app/src/main/assets/page-touch.js) | 滑动中点固定按钮、弹窗背景锁定 | Fixed controls during a fling and modal scroll locking |
| [control-motion.js](../app/src/main/assets/control-motion.js) · [liquid.css](../app/src/main/assets/liquid.css) | 按压反馈、开关拖动、键盘与手势取消 | Local highlights, switch drags, keyboard input and gesture cancellation |
| [view-blocks.js](../app/src/main/assets/view-blocks.js) | 长列表分段绘制、滚动位置恢复 | Bounded list rendering and scroll restoration |
| [records.js](../app/src/main/assets/records.js) | 导入校验、去重、恢复和日历导出 | Import validation, deduplication, recovery and ICS export |
| [i18n.js](../app/src/main/assets/i18n.js) · [messages.js](../app/src/main/assets/messages.js) | 八种语言、日期和界面用语 | Eight locales, date formatting and interface copy |
| [dock-glass.js](../app/src/main/assets/dock-glass.js) · [tab-lens.js](../app/src/main/assets/tab-lens.js) | 导航栏折射、拖动和回弹 | Refraction, dragging and spring motion |
| [dialog-motion.js](../app/src/main/assets/dialog-motion.js) · [dialogs.css](../app/src/main/assets/dialogs.css) | 搜索、弹窗转场、表单排版与键盘适配 | Search layout, shared dialog surface, field alignment and keyboard resizing |
| [plus-motion.js](../app/src/main/assets/plus-motion.js) | 加号弹窗开合、反向与键盘适配 | Reversible editor transitions and keyboard resizing |

## 构建和回归 · Build and regression tests

```sh
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
npm ci
npm test
```

Windows PowerShell 使用 `.\gradlew.bat`，先将 `JAVA_HOME` 指向 JDK 17，并设置 `ANDROID_HOME` 或在 Android Studio 中选择 SDK
On Windows use `.\gradlew.bat` with JDK 17 and configure the Android SDK in Android Studio or via `ANDROID_HOME`

- [JVM tests](../app/src/test/java/app/atunio/mobile) cover time-zone transitions, leap days, delayed alarms, channel availability, UTF-8 and the 2 MiB import limit
- [Browser checks](../checks/run.cjs) cover record round trips, corrupted input, midnight rollover, pending drafts, 1,750 seeded navigation steps, search, localization, punctuation, lens motion, glass sampling, long presses, popup reversal and short viewports
- [玻璃控件测试](../checks/liquid.cjs) 比较圆钮边缘和时间滚轮中央的像素，核对按钮间隙、取消操作以及主题切换结束时的点击目标
- [Glass checks](../checks/liquid.cjs) compare the two lens rims and the clear strip in the time picker, then check the gap, cancellation and the first interactive frame after an appearance change
- [开关测试](../checks/switches.cjs) 覆盖反向拖动、多指打断、纵向滚动、键盘操作和通知权限被拒后的状态
- [Switch checks](../checks/switches.cjs) cover direction changes, extra fingers, vertical scrolling, keyboard input and denied notifications
- [弹窗测试](../checks/transitions.cjs)用模拟号码检查输入框位置、遮号匹配、筛选和滚动位置恢复、动画中途返回、玻璃位移图复用与减少动态效果
- [Transition checks](../checks/transitions.cjs) use fictional numbers to exercise keyboard resizing, masked search, filter and scroll restoration, interrupted animations, glass reuse and reduced motion
- [操作测试](../checks/actions.cjs) 对每次真实触摸检查目标、记录、页面、设置和原生接口调用 使用模拟文件和通知，不操作实际账号
- [Action checks](../checks/actions.cjs) verify touch targets and compare records, active tab, preferences and native calls after each operation using simulated files and notifications
- [背景比对](../checks/background.cjs) 在深浅两种模式下暂停过渡，只隐藏浮层的绘制结果并比较下层像素，同时核对滚动位置和可点击状态
- [Background checks](../checks/background.cjs) pause transitions, hide only the overlay paint and compare geometry, pixels and hit testing underneath in both color schemes
- [手势](../checks/gestures.cjs)与[长列表](../checks/long_lists.cjs)覆盖连点、触摸取消、提醒打断底栏拖动、惯性滚动、500 条号码遍历、筛选与详情返回
- [Gesture](../checks/gestures.cjs) and [long list](../checks/long_lists.cjs) checks exercise interrupted taps, notifications during a tab drag, inertia, 500 fictional records, filters and returning from details
- [键盘测试](../checks/keyboard.cjs) 覆盖 8 种语言、横竖屏、键盘高度变化和旧系统的窗口缩放，检查表单、提示、搜索与底页位置
- [Keyboard checks](../checks/keyboard.cjs) exercise all eight languages in portrait and landscape as the keyboard height changes, including resized windows, field validation, search and background scrolling
- [选择器测试](../checks/pickers.cjs) 用 2028 年闰日作基准，逐个点击 1900 至 2028 年、两个月的日期以及小时和分钟滚轮
- [Picker checks](../checks/pickers.cjs) start on leap day in 2028 and test every year back to 1900, both months of dates and every value on the hour and minute wheels
- `node checks/screenshots.cjs` regenerates documentation images from fictional cards in isolated Chrome contexts

## 真机验证 · Device checks

1. 在 Android Studio 的 Running Devices 选择测试设备，在设置页缓慢上下滚动，检查底栏边缘的文字和顶部按钮的清晰度

   In Running Devices, scroll Settings both ways and inspect text crossing the bottom edge and the fixed header
2. 长按底栏后松开，再横拖切换页面，确认没有白色选择区域，输入框内仍可选字

   Hold, release and drag a tab, checking for unwanted selection while preserving selection in text fields
3. 连点 **＋**，打开键盘，进入日期选择，再按系统返回，检查草稿和按钮位置

   Reverse the editor mid-animation, open the keyboard and date picker, then use Back and check the draft and button position
4. 打开搜索并切换「全部」与「待处理」，输入关键词、打开详情再返回，检查关键词、筛选和滚动位置 打开和关闭键盘时留意输入框的位置

   Type a query, switch between All and Due soon, open a result and go back to verify the query, filter and scroll position, then check that the field stays in place as the keyboard moves
5. 快速滑动后立刻点固定按钮，检查是否只触发一次 从记录页保存修改，再撤销并切换到日程页，检查提示条和原来的滚动位置

   Tap a fixed control during a fling and check for exactly one action, then edit from History, undo, and switch to Agenda to check scroll position and message dismissal
6. 仅在独立测试设备或模拟器上用虚构号码验证权限拒绝与恢复、重启重排、通知点击和文件选择器

   Use a dedicated test device or emulator and fictional records to check permission denial and regrant, reboot scheduling, notification taps and document providers

浏览器模拟原生接口，不能替代厂商系统的实际通知投递测试

Browser checks simulate the Android bridge and cannot verify system notification delivery on every device

## 实现说明 · Implementation notes

Android 11 及以上由原生层单独传入键盘遮挡高度，只缩短对话框的可用区域 系统栏和屏幕切口仍由外层容器处理，旧系统沿用窗口缩放 键盘上方空间不足时，加号移到表单侧边，保存和返回共用一行

On Android 11 and later the host sends the keyboard overlap to the dialog while reserving system bars and display cutouts separately, with window resizing on older releases

When space is limited, the add control moves beside the form and the Save and Back actions share a row

玻璃效果使用 WebView 的实时后景采样，尺寸变化后才更新位移图，顶部渐隐层在品牌和操作按钮之前遮住滚动内容，旧版 WebView 的滤镜效果可能简化

The glass effect samples the live backdrop and rebuilds displacement maps on geometry changes, with a fade that keeps scrolling text out of the header controls

Older WebView releases may render simpler effects

顶部两个圆钮共用一张位移图，分别采样各自下方的壁纸 滚轮只在选中带的上下边缘折射数字，中央保持清晰 列表上的按压反馈会等候 56 毫秒判断是否起滑，避免每次滚动都先重绘整行

The two circular actions share a displacement map and sample separate parts of the wallpaper

On the time picker, only the top and bottom edges of the selection band bend the digits

A 56 ms delay on scrollable rows lets an initial swipe cancel the highlight before it is painted

搜索框固定在面板顶部，键盘只改变结果列表可用高度 弹窗内切换页面时仅缩放背景，文字保持原有字号 弹窗打开期间暂停重算底栏折射图，关闭后根据最终尺寸更新，最多保留最近三组尺寸

The search field stays at the top as the keyboard changes the space available to results

During nested navigation the background changes size while text retains its natural scale

The dock defers filter updates until dismissal and caches up to three sets of dimensions

日历导出采用本地浮动时间，使用 [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.1) 规定的换行和转义规则

Calendar events use floating local time with UTF-8 content folding and escaped titles

调试版允许在可信电脑上通过 `chrome://inspect/#devices` 检查本地页面，发布版关闭此接口

WebView inspection is available in debug builds on trusted computers and disabled in release builds
