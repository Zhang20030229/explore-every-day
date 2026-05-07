# 时序规划

一个移动优先的时间管理 PWA，核心交互是日视图时间轴。你可以在手机浏览器里打开，点击时间轴快速安排日程，并把网页添加到手机桌面作为应用使用。

现在项目也已经升级为 `Capacitor Android` 工程，可继续导出原生 `APK`。

## 当前版本能力

- 日程时间轴可视化展示，按开始/结束时间形成任务块
- 点击时间轴空白处快速新增任务
- 快速模板：专注块、会议、运动、晚间复盘
- 本地持久化存储，刷新页面后仍保留你的安排
- 任务完成状态、编辑、删除、复制前一天安排
- PWA 清单和离线缓存，适合继续封装为手机应用

## 本地运行

1. 在项目目录执行 `npm start`
2. 浏览器打开 `http://localhost:4173`
3. 如果手机和电脑在同一局域网，也可以打开终端里打印出来的局域网地址进行预览

## Android APK 工程

- 首次初始化后，Android 工程位于 `android/`
- 每次修改网页代码后，执行 `npm run cap:android`，会重新构建 `www/` 并同步到 Android 工程
- 如果本机装好了 Android Studio，可以执行 `npm run cap:open` 打开原生工程

### 导出 APK

1. 安装 `JDK 17+`
2. 安装 `Android Studio` 和 `Android SDK`
3. 执行 `npm run cap:android`
4. 用 Android Studio 打开 `android/`
5. 在 Android Studio 中执行 `Build > Build Bundle(s) / APK(s) > Build APK(s)`

如果只想命令行构建，也可以在环境完整后进入 `android/` 执行 `gradlew.bat assembleDebug`

## 在 vivo 手机上使用

- 预览：直接通过局域网地址在手机浏览器访问
- 安装成桌面 App：建议把这个项目部署到支持 HTTPS 的静态托管平台，再用手机浏览器打开并添加到桌面

## 架构说明

这版实现采用轻量的分层结构，便于后续继续扩展：

- `src/store.js`：本地数据存储与读写
- `src/schedule-service.js`：时间段计算、冲突检测、统计汇总
- `src/date-utils.js`：日期和时间格式化
- `src/main.js`：界面渲染和交互编排
- `scripts/build-web.js`：生成供 Capacitor 使用的 `www/` 构建产物
- `capacitor.config.json`：Android 壳工程配置
- `android/`：Capacitor 生成的原生 Android 工程

如果后面你想继续做成真正的 Android 安装包，我们可以在这套交互和数据模型基础上继续封装成 Capacitor 或原生 Android 版本。
