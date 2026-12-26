<p align="center">
  <img src="docs/images/icon.png" width="82" alt="ATunio">
</p>

<h1 align="center">ATunio</h1>

<p align="center"><strong>离线管理多张 SIM 卡、eSIM 和网络号码的保号日期</strong></p>
<p align="center">简体中文 · <a href="README.en.md">English</a></p>
<p align="center">Android 8.0+ · 2.1.3 · <a href="LICENSE">MIT</a></p>

<p align="center">
  <img src="docs/images/zh-CN-home.jpg" width="23%" alt="深色首页按到期日显示保号倒计时">
  <img src="docs/images/zh-CN-agenda.jpg" width="23%" alt="浅色月历区分首次提醒日和到期日">
  <img src="docs/images/zh-CN-search.jpg" width="23%" alt="搜索框和全部、待处理两组结果数量">
  <img src="docs/images/zh-CN-add.jpg" width="23%" alt="从加号展开的添加号码表单">
</p>

ATunio 根据上次保号日期和周期计算下次截止日期，无需注册账号，也无需联网 图中使用模拟数据

## 第一次使用

1. 点击右下角 **＋**，选择预设或手动填写运营商 卡片名称和完整号码都可以留空
2. 选择上次完成有效操作的日期，填写周期和提前提醒天数 保存前可以预览提醒日和到期日
3. 在 **设置 → 本地通知** 中授权通知，并选择每天的提醒时间，默认按手机当地时间 09:00 检查
4. 按运营商要求完成有效操作后，打开卡片并选择 **确认已保号** 新周期从确认当天计算，误操作可立即撤销

> 预设周期仅供参考，请核实当前套餐规则 应用不会发送短信、拨打电话、自动充值或向运营商确认续期

## 查看和管理

| 位置 | 可以做什么 |
| --- | --- |
| 首页 | 查看最近到期的号码和周期进度，按到期日或名称排序 |
| 日程 | 按月份或日期筛选 浅色点表示接下来的首次提醒日，实色点表示截止日 |
| 记录 | 按月份回看已确认的操作，查看近 7 天、本月和累计次数 |
| 设置 | 切换外观和语言，管理提醒时间、号码遮挡和 JSON 备份 |
| 右上角搜索 | 按名称、运营商或号码筛选 选择「待处理」只看需要保号的号码 从详情返回时保留关键词、筛选和列表位置 |
| 右上角铃铛 | 查看已进入提醒期的号码，包括逾期和今天到期的号码 |

- 支持简体中文、繁体中文、英语、日语、德语、西班牙语、法语和葡萄牙语，外观与语言可独立跟随系统
- 可以横向拖动底栏镜片切换页面，轻点当前页回到顶部 再次点 **＋** 收回添加窗口，有未保存的修改时会先询问
- 到达提醒日后每天检查一次，直到确认完成 系统调度、省电策略或关闭通知可能导致延迟或缺失，强行停止应用后请重新打开
- 在详情里导出单次 ICS 日历事件 首次提醒时间已过时，使用下一个本地提醒时段 更改周期或时间后请重新导出，旧文件不会自动更新

## 数据与隐私

- Android 清单仅请求通知和开机广播权限 网页资源随 APK 打包，应用没有网络权限、账号服务或统计 SDK
- 号码和记录保存在应用本地 开启遮号后，列表与搜索只使用号码末四位，编辑页面和备份仍包含原始号码
- **JSON 是明文文件**，包含完整号码、备注和历史记录 请在卸载、清除应用数据或更换签名之前先导出，妥善保管文件，切勿提交到公开仓库
- 导入使用系统文件选择器，文件上限 2 MiB 支持 ATunio 版本 1 的备份、旧版卡片数组及含有 `cards` 数组的旧版对象 导入前会校验整份文件并显示新增和跳过数量，同一编号的卡片以本机为准，不覆盖现有内容
- 本机记录无法解析时，首页提供原始文件导出和恢复入口 请先导出原始文件，再确认使用有效备份替换
- 备份仅包含卡片和保号历史，更换设备后请单独检查通知授权、提醒时间和外观设置

## 构建和测试

使用 **JDK 17**、Android SDK Platform 35 和随项目提供的 Gradle 8.11.1 可直接在 Android Studio 打开仓库根目录，完成同步后选择 `app` 与目标设备

```sh
git clone https://github.com/Zsteok/ATunio.git
cd ATunio
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

Windows PowerShell 请将 `./gradlew` 换成 `.\gradlew.bat` 调试 APK 位于 `app/build/outputs/apk/debug/app-debug.apk`，包名为 `app.atunio.mobile` 覆盖安装需要相同签名，仓库不含签名密钥

界面测试需要 Node.js 20 或更高版本、npm 和本机 Google Chrome 测试只操作独立浏览器上下文，无需连接手机

```sh
npm ci
npm test
```

[开发与验证指南](docs/DEVELOPMENT.md) 介绍了代码结构、手动检查步骤和测试范围 反馈问题时请附系统版本、WebView 版本和复现步骤，使用虚构号码并遮盖个人信息

## 许可

ATunio 原创代码采用 [MIT 许可证](LICENSE) 构建工具、设计参考和相关链接见 [第三方说明](THIRD_PARTY_NOTICES.md)
