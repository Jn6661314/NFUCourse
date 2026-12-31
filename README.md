# Jn Schedule（南苑Course 本地化 / 网页版 / 纯本地安卓版）
广州南方学院课表

基于「南苑Course」（NFU Course，原作者 `Zero__Night <candy_night@163.com>`）前端二次开发的课表与教务查询工具，后端全自研，不仅能完美实现原有课表和查分功能，还能支持安卓小组件，更好用更方便，提供三端形态：

- **纯本地安卓 APP（推荐）**：Releases 提供已签名 `JnSchedule.apk`，Android 7.0+ 可直接安装。内嵌全部前端资源与应用内 `127.0.0.1` HTTP 服务，Java 直连教务系统，不依赖任何云服务，登录凭据只留在手机本地。
- **网页版**：浏览器端完成教务登录与解析，服务端仅提供静态资源与白名单透明转发（受浏览器同源策略限制，无法完全省去转发通道），优点是你直接把本项目链接扔workbuddy就能让它帮你托管到其免费的云服务就能直接得到专属链接，这种只为你一个人访问的网站会很安全！
- **微信小程序本地化源码**：原始还原源码与本地化副本，可在微信开发者工具中运行。

## 功能

- 教务账号登录、真实课表与成绩/GPA 查询（RSA PKCS#1 v1.5 加密，Cookie 会话）
- 双端自定义学期课表切换：默认当前学期，可临时查看上学期 / 下学期并一键重置
- 课程点击详情弹窗（课程名、教室、教师、周次节次、时间段、学分等）
- 安卓端上课提醒通知：按课表周次/节次与开学日期计算未来两周课程，上课前 10 分钟发出系统通知，支持开机后自动重排
- 安卓端手动检查更新、免重装热更新（下载热更包覆盖本地 WebView 资源并即时生效），以及完整 APK 兜底
- 公告、壁纸、考试与设置页面

## 下载安装

前往 [Releases](../../releases) 下载最新 `JnSchedule.apk`（minSdk 24 / targetSdk 35，v1+v2+v3 签名），安装到 Android 7.0 及以上设备即可使用，无需后端服务。

首次开启「上课提醒（通知）」时，Android 13+ 会申请通知权限；若使用免重装热更新，请保持版本号对应的签名一致（本地构建说明见下）。

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `NFUCourse/` | 原小程序反编译还原源码（保留原作者署名） |
| `NFUCourse_Local/` | 本地化小程序源码，含学期切换栏 |
| `NFUCourse_Web/` | 网页版：`public/` 前端与运行时、`jwxt-browser.js` 浏览器端教务客户端、`server.js` 静态与转发服务、`build.js` 构建脚本 |
| `NFUCourse_Android/` | 纯本地安卓原生工程与 `build.py` 构建脚本（无 Gradle 依赖） |
| `localize.py` | 小程序本地/线上域名切换（`python localize.py` / `--restore`） |
| `mock_server.js` | 本地模拟后端，便于无教务账号时调试 |
| `wxapkg_tool.py` | 微信缓存 wxapkg 解密解包工具 |

## 本地构建

### 网页版

```bash
npm install
node NFUCourse_Web/build.js       # 由 NFUCourse_Local 生成 public/manifest.js 与 public/bundle.js
node NFUCourse_Web/server.js      # 默认监听 PORT=8787
```

### 安卓 APK

仅需 JDK 17+ 与 Android SDK（build-tools + 任一 android-35 平台），无需 Gradle：

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
python NFUCourse_Android/build.py
```

签名配置（可选，默认在 `NFUCourse_Android/jn-local.jks` 自动生成，与 Release 保持同一签名以确保升级兼容）：

```bash
export JN_KEYSTORE=/path/to/release.jks
export JN_KEY_PASS=your-store-password
export JN_KEY_ALIAS=your-alias
```

构建流程：`aapt2` 编译资源 → `javac` 编译 Java → `d8` 生成 DEX → `zipalign` 对齐 → `apksigner` 签名并校验。产物为 `NFUCourse_Android/JnSchedule.apk`。

## 隐私与 AppID 配置

- 仓库、网页版与安卓 APK 均**不硬编码**任何微信小程序 AppID 或第三方小程序跳转 ID；网页版与安卓 APP 无需这些 ID 即可正常运行。
- 若在本机微信开发者工具中需要恢复「南苑地图 / 南苑Nest」跳转，请在本地 `NFUCourse_Local/app.js` 的 `globalData.miniAppIds` 中自行填写 `map` / `nest`，且不要提交到公开仓库。
- 网页版如需自定义 `getAccountInfoSync().miniProgram.appId`，可在页面加载前注入 `window.__JN_APP_ID__`；默认返回 `local_web_app`。

## 署名与许可

- 原小程序「南苑Course」作者：`Zero__Night`，联系邮箱 `candy_night@163.com`；应用内署名已保留。
- 本地化、网页版与安卓端由 `Jn` 维护。
- 本项目采用 [MIT License](LICENSE)。
- 仅供内部学习使用，请遵守所在学校教务系统使用规范；本项目不收集、不上传用户学号与密码。
