# OpenList-Frontend_NextCloud-theme

![License MIT](https://img.shields.io/badge/license-MIT-green)
[![GitHub package.json version](https://img.shields.io/github/package-json/v/MeTerminator/OpenList-Frontend_NextCloud-theme)](https://github.com/MeTerminator/OpenList-Frontend_NextCloud-theme)
[![NPM Version](https://img.shields.io/npm/v/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)
[![NPM Downloads](https://img.shields.io/npm/dw/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)
[![NPM Last Update](https://img.shields.io/npm/last-update/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)

[简体中文](#简体中文) · [English](#english) · [GitHub](https://github.com/MeTerminator/OpenList-Frontend_NextCloud-theme)

## 简体中文

OpenList 文件工作区将目录浏览、文件预览和常用文件操作整合在同一个界面。文件管理、管理后台和登录页采用受 Nextcloud 启发的视觉风格。

### 登录

新版登录页采用蓝色背景和居中的半透明表单，卡片上方显示当前配置的站点 Logo。密码输入框右侧的眼睛按钮可切换密码可见性。

- 默认使用账号和密码登录。需要两步验证时，提交后会出现验证码输入框。
- 启用 WebAuthn 后，选择 **使用设备登录** 可以通过通行密钥或安全密钥登录。选择 **使用密码登录** 可切回密码输入框。
- LDAP、单点登录和游客浏览仍按当前配置及访问权限提供。

### 文件工作区

- **文件树与标签页。** 单击文件夹展开或折叠，双击打开或切换到已有标签页，中键单击会新开一个标签页。单击文件名打开预览。也可用 **+** 或文件夹菜单里的 **在新标签页中打开**。标签页开关时横向展开或收拢，最后一个标签页不占用关闭按钮的空间。动画遵循系统的减少动态效果设置。窄屏可通过文件树按钮展开侧栏。
- **网格文件名。** 文件名只显示一行，过长时用省略号截断主文件名，保留扩展名。鼠标悬停可查看完整名称。
- **滚动与搜索。** 文件列表和预览在工作区内滚动，页眉和标签栏保持可见。从子目录或文件预览返回上层目录时，会恢复离开前的滚动位置。点击标签栏右侧箭头返回顶部。启用搜索索引后，可从页眉或按 Ctrl/Cmd+K 打开搜索。
- **整理和多选。** 有写入权限时，文件夹工具栏提供上传、新建文件、新建文件夹等操作。也可刷新目录或切换复选框。按住 Ctrl/Cmd 单击可选中或取消选中，拖动文件区空白处可框选。右键打开操作菜单，悬停或聚焦底部操作栏图标可查看名称。
- **跨标签页复制与移动。** 选择文件后执行 **复制** 或 **剪切**，进入目标目录并选择 **粘贴到此处**。在确认框中可以展开 **文件清单**，核对目标目录和将要操作的项目。清单默认收起，项目较多时可以滚动。确认框还提供覆盖、跳过及仅复制新项目等选项。只选择文件时可跟踪传输种子附属文件，也可使用 Ctrl/Cmd+C、X、V 快捷键。
- **预览、分享和压缩包。** 文件预览页的三点菜单按文件类型和权限显示操作。分享页隐藏文件树。预览压缩包时，顶部和三点菜单始终对应压缩包本身，包内文件可通过右键下载或复制链接。包内条目需要解压后才能重命名。
- **管理后台。** 从文件侧栏进入 **管理**。后台页眉根据 Logo 和站点名称自适应宽度，空间不足时名称会完整换行。

### 构建

使用 [构建脚本](./build.sh)。`--dev` 构建开发版本，`--release` 构建发布版本并检查 Git 标签与包版本是否一致。用 `--compress` 或 `--no-compress` 控制压缩产物，`--enforce-tag` 强制检查标签，`--skip-i18n` 跳过翻译构建。完整命令和环境变量见下方的 [Build](#build)。

### 许可证与致谢

本项目使用 MIT 许可证。OpenList 是由社区维护的 AList 分支。[OpenList](https://github.com/OpenListTeam/OpenList) · [AList](https://github.com/AlistGo/alist)

## English

OpenList’s file workspace brings directory browsing, file previews, and common file operations into one view. The file browser, administration pages, and sign-in screen share a visual style inspired by Nextcloud.

### Sign in

The redesigned sign-in screen uses a blue background and a centered translucent form, with the configured site logo above it. Use the eye button to toggle password visibility.

- Sign in with your account and password by default. If two-factor authentication is required, enter the verification code when prompted.
- When WebAuthn is enabled, select **Log in with a device** to use a passkey or security key. Select **Log in with a password** to return to the password form.
- LDAP, single sign-on, and guest browsing remain available according to the current configuration and access permissions.

### Working with files

- **Browse in tabs.** Click a folder in the sidebar tree to expand or collapse it. Double-click its name to switch to its existing tab or open one. Middle-click to open another tab for the same folder. Select a file name to open its preview. Use **+** to open a tab, or choose **Open in new tab** from a folder’s action menu. Tabs expand and collapse horizontally, moving the following tabs and the **+** button with them. When only one tab remains, its close button and the space it occupied collapse. These animations respect the system’s reduced-motion preference. On small screens, use the file tree button to show or hide the sidebar.
- **Grid filenames.** Filenames stay on one line. Long names are shortened with an ellipsis before the file extension. Hover over a filename to see it in full.
- **Scroll and search.** File lists and previews scroll inside the workspace while the header and tab bar stay visible. When you return to a parent folder from a subfolder or file preview, the workspace restores your previous scroll position. Use the arrow at the right end of the tab bar to return to the top. When search indexing is enabled, use the header search button or Ctrl/Cmd+K.
- **Create and organize.** The folder toolbar provides upload, new file, and new folder actions when you have write access. Use the adjacent icons to refresh the directory or toggle selection checkboxes.
- **Select multiple items.** Ctrl-click (Cmd-click on macOS) a file or folder to enter selection mode or toggle that item. Use a regular right-click to open the action menu. You can also drag from an empty part of the file area, including the space below the last row. The bottom toolbar shows the available actions. Hover over an icon or focus it with the keyboard to reveal its label.
- **Copy or move across tabs.** Select items, choose **Copy** or **Cut**, open the destination folder, and choose **Paste here**. The confirmation dialog shows the destination. Expand **Files and folders** to review the names of the items you’re about to copy or move. The list starts collapsed, uses separate icons for files and folders, and scrolls when it contains many items. Select the heading again to collapse it. You can also choose whether to overwrite or skip existing files. Copy operations can also add only new files and folders. When the selection contains only files, you can include transfer seed sidecars. The usual Ctrl/Cmd+C, X, and V shortcuts also work in the file workspace.
- **Work with previews and shares.** The three-dot button in a file preview opens the same action menu as the file list, with actions based on file type and permissions. Public share pages use the full content area and hide the file tree.
- **Browse inside archives.** Open a supported archive to browse folders and preview files inside it. The main header and its three-dot menu always refer to the archive file itself. Right-click a file inside the archive to download it or copy its download link. Extract an entry before renaming it.
- **Open administration.** Choose **Manage** in the file sidebar. The administration header sizes the brand area to fit the logo and site name. The name stays on one line when space permits and wraps in full on narrow screens.

### Build

You can use [the build script](./build.sh).

```plaintext
Usage: ./build.sh [--dev|--release] [--compress|--no-compress] [--enforce-tag] [--skip-i18n]

Options (will overwrite environment setting):
  --dev         Build development version
  --release     Build release version (will check if git tag match package.json version)
  --compress    Create compressed archive
  --no-compress Skip compression
  --enforce-tag Force git tag requirement for both dev and release builds
  --skip-i18n   Skip i18n build step

Environment variables:
  OPENLIST_FRONTEND_BUILD_MODE=dev|release (default: dev)
  OPENLIST_FRONTEND_BUILD_COMPRESS=true|false (default: false)
  OPENLIST_FRONTEND_BUILD_ENFORCE_TAG=true|false (default: false)
  OPENLIST_FRONTEND_BUILD_SKIP_I18N=true|false (default: false)
```

### License

MIT

### Credits

[OpenList](https://github.com/OpenListTeam/OpenList) is a resilient, community-driven fork of [AList](https://github.com/AlistGo/alist) — built to defend open source against trust-based attacks.
