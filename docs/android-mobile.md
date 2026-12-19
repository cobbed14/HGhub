# HGhub Android 移动端

Android 端沿用现有 React + Tauri 2 业务代码，桌面端壳层与接口保持不变。原生工程位于 `src-tauri/gen/android/`，已从忽略列表中放行并纳入版本管理；Gradle 构建目录、生成的配置、JNI 动态库和签名文件仍被忽略。

## 移动端体验

- 悬浮玻璃质感底栏：图标 + 文字、58px 高度、等宽四分区、跟手高亮胶囊；底栏下沿为系统手势区留白，不再用细小的纯文字按钮。视频页在浅色主题下仍用亮青选中色，保持对深色玻璃的对比度。
- Android 安全区：顶部状态栏区域至少 24px，底部系统导航/手势区域至少 24px；页面底部留白与底栏高度同步，最后一行内容可以滚动到底栏上方。
- 搜索：输入法回车键显示「搜索」，键盘弹出（`adjustResize` 使 WebView 高度下降）时自动收起底栏；系统返回键只收起键盘、输入框仍保持焦点时，底栏也会随高度恢复而回来。清空按钮、热门题材、榜单切换和加载更多均加大触控区域。
- 分类横滑：修复 `scroll-snap` 把第一张卡片吸到屏幕边缘的问题，保留 16px 左侧栅格。
- 登录：移动端底部抽屉内的输入框、登录/注册切换、关闭与提交按钮增高，补充输入类型、自动填充和错误提示语义。
- 首页异常态：加载失败/空数据时仍保持沉浸式深色表面与亮青选中色，浅色主题下不会出现白底白色状态栏图标或深蓝字压深色底栏；360px 宽真机上“我的”副标题保持单行。
- 原生桥接（`src/mobile.ts` → `MainActivity.kt`）：
  - 复制文本优先走 Android `ClipboardManager`，不再依赖在 WebView 中可能失效的 `navigator.clipboard`。
  - 点击全屏时真正请求系统横屏；退出全屏、按系统返回键或组件卸载时恢复方向。
  - 全屏播放时隐藏状态栏/导航栏（边缘滑动可临时唤出），退出后恢复。
  - 状态栏与系统导航栏图标颜色随应用内主题和所在页面切换。
  - 视频播放期间设置 `FLAG_KEEP_SCREEN_ON`，暂停、失焦或退出时清除。
- 启动窗口：原生主题使用深色启动背景，并关闭系统强制深色；键盘弹出使用 `adjustResize`。

## 工程信息

| 项目 | 值 |
| --- | --- |
| 应用名 | HGhub |
| applicationId | `com.hghub.huangguo` |
| 版本 | 1.2.8（versionCode 1020800） |
| 最低系统 | Android 7.0（API 24） |
| targetSdk / compileSdk | 36 |
| 真机目标 | `aarch64`（arm64-v8a） |
| NDK | 28.2.13676358 |

## 本地验证

```bash
pnpm build
pnpm test:mobile-layout
```

`test:mobile-layout` 用真实 React 应用、Android UA、触屏与移动视口运行，仅替换 Tauri IPC 和原生桥接，不访问上游站点。它会检查 320×694、360×800、390×844、430×932、844×390 五种视口下四个标签的胶囊对齐、触控尺寸、安全区、横滑栅格、搜索触控、模拟输入法导致的高度收缩与收起恢复、原生剪贴板、系统栏颜色同步、系统返回键层级，以及浅色主题下首页失败态的深色表面和选中色。报告与截图输出到 `test-results/mobile-layout/`。

测试环境没有 Playwright 对应版本的 Chromium 时，可用 `BROWSER_EXECUTABLE` 指定已安装的 Chrome/Edge；脚本也会自动尝试 Windows 默认安装位置。

## 上游线路切换与自动回退（v1.2.8）

原 `huangguoai.com` / `.ai` 已不可作为默认上游（本地 DNS 返回过期且域名不匹配的证书，两个旧域名均无法完成 TLS）。v1.2.8 改用两个实测可达、证书有效的接口镜像：

- 主节点 `https://thu.lbvrhyir.cc`
- 备用节点 `https://pku.xxbgwypx.cc`

游客业务请求先走当前节点，单节点最多等待 8 秒；网络、TLS、HTTP、JSON 或业务失败时依次尝试备用节点。成功后自动把可用节点写入 `line.json`，后续请求沿用新节点。升级时 `bind_base` 会忽略旧版本保存的失效线路。设置里的「全部检测」探测真实 `GET /api/videos?page=1&size=1` 并要求 JSON；直接接口携带 `X-HG-Public-JSON: 1`。分类仅保留当前在线且有内容的「短剧」「漫剧」，离线分类（AI 换脸、AI 魔改）不再加载。

镜像目前仅供游客浏览：`trusted_auth_origin` 仍仅信任官方原域名，不会把账号密码或 token 发给镜像。原主域名恢复前，登录/注册/互动不可用。

## 真机验证（v1.2.8）

最终 1.2.8 arm64 release 包已覆盖安装到 vivo X300 Pro（V2502A，Android 16 / API 36），系统记录 `lastUpdateTime=2026-12-19 16:45:12`，冷启动 `Status: ok`、`COLD`、`TotalTime: 110ms`，崩溃缓冲区为空。真机实测：

- 首页真实片单、封面、视频解码并自动播放；连续截图进度点从 x=71 → x=145 → x=200，播放时窗口 flags 包含 `KEEP_SCREEN_ON`。
- 真实搜索「都市」返回 20 条结果，真实封面与互动统计加载。
- 分类只展示「短剧」「漫剧」及排行榜/吃瓜入口，真实封面加载，无离线分类请求。
- 底栏、页面切换、键盘弹出/收起与硬件返回、主题/系统栏图标等移动端壳层验证继续通过。
- Rust 实网测试分别通过两个镜像的 TLS、列表、详情、播放地址；另一联网测试从失效旧域名发起请求，2.67 秒内自动回退到主镜像并更新活动线路。

原始真机截图在交付目录 `deliverables/device-evidence-v1.2.8/`，含成人内容，仅作本地验收。登录/注册未在真机验证，因为镜像仅支持游客且原官方域名仍失效；没有任何关闭 TLS 或绕过证书校验的行为。第三方线路以后仍可能变更，“随时可用”通过双节点健康回退降低中断，不构成永久可用保证。

## 构建与签名

准备 Node.js、pnpm、Rust、JDK 17、Android SDK Platform 36、Build-Tools 36.0.0 与 NDK 28.2.13676358，并安装 `aarch64-linux-android` Rust 目标。设置 `ANDROID_HOME`、`NDK_HOME`、`JAVA_HOME` 后：

```bash
pnpm install --frozen-lockfile
pnpm tauri android build --apk --target aarch64
```

产物位于 `src-tauri/gen/android/app/build/outputs/apk/arm64/release/`。

如果 Windows 未允许创建符号链接，`tauri android build` 可能在 Rust 编译完成、复制 `.so` 时以 `Creation symbolic link is not allowed for this system` 结束。此时可以开启 Windows 开发者模式，或改用 Gradle 直接打包：

1. 运行上面的 Tauri 命令，让前端产物、Tauri 配置与 release 动态库生成完成。
2. 把 `src-tauri/target/aarch64-linux-android/release/libhuangguo_client_lib.so` 复制为 `src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a/libhuangguo_client_lib.so`。
3. 在 `src-tauri/gen/android` 中执行 `.\gradlew.bat assembleArm64Release -x rustBuildArm64Release -x rustBuildUniversalRelease`。

签名读取 `src-tauri/gen/android/key.properties`，引用的密钥保存在同目录的 `hghub-mobile-release.jks`。两者已被 Git 忽略，只留在本机：请私下备份，丢失后无法覆盖升级已安装的应用，泄露后他人可冒名签名。新机器没有这两份文件时，release 会回退为未签名包；请用 `keytool` 生成自己的密钥并写入 `key.properties`（`storePassword`、`keyPassword`、`keyAlias`、`storeFile`）。

## 已纳入版本管理的定制文件

- `src/mobile.ts`：前端到 Android 宿主的受控桥接。
- `src-tauri/gen/android/app/src/main/java/com/hghub/huangguo/MainActivity.kt`：剪贴板、方向、沉浸式系统栏、常亮与 JS 接口注册。
- `src-tauri/gen/android/app/src/main/AndroidManifest.xml`：`adjustResize` 输入法模式。
- `src-tauri/gen/android/app/src/main/res/values*/themes.xml`、`colors.xml`：深色启动背景与系统强制深色关闭。
- `src-tauri/gen/android/app/build.gradle.kts`：本地 release 签名配置（密钥路径与口令保存在被忽略的 `key.properties`）。

不要直接重跑 `tauri android init` 覆盖这些原生定制；需要重新生成时应先备份并同步上述改动。
