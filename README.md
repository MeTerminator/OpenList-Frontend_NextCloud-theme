# OpenList (frontend)

![License MIT](https://img.shields.io/badge/license-MIT-green)
[![GitHub package.json version](https://img.shields.io/github/package-json/v/OpenListTeam/OpenList-Frontend)](./package.json)
[![NPM Version](https://img.shields.io/npm/v/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)
[![NPM Downloads](https://img.shields.io/npm/dw/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)
[![NPM Last Update](https://img.shields.io/npm/last-update/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)

OpenList’s file workspace brings directory browsing, file previews, and common file operations into one view. The file browser and administration pages share a visual style inspired by Nextcloud.

## Working with files

- **Browse in tabs.** Click a folder in the sidebar tree to expand or collapse it. Double-click its name to switch to its existing tab or open one. Middle-click to open another tab for the same folder. Select a file name to open its preview. Use **+** to open a tab, or choose **Open in new tab** from a folder’s action menu. Tabs expand and collapse horizontally, moving the following tabs and the **+** button with them. When only one tab remains, its close button and the space it occupied collapse. These animations respect the system’s reduced-motion preference. On small screens, use the file tree button to show or hide the sidebar.
- **Scroll and search.** File lists and previews scroll inside the workspace while the header and tab bar stay visible. Use the arrow at the right end of the tab bar to return to the top. When search indexing is enabled, use the header search button or Ctrl/Cmd+K.
- **Create and organize.** The folder toolbar provides upload, new file, and new folder actions when you have write access. Use the adjacent icons to refresh the directory or toggle selection checkboxes.
- **Select multiple items.** Ctrl-click (Cmd-click on macOS) a file or folder to enter selection mode or toggle that item. Use a regular right-click to open the action menu. You can also drag from an empty part of the file area, including the space below the last row. The bottom toolbar shows the available actions. Hover over an icon or focus it with the keyboard to reveal its label.
- **Copy or move across tabs.** Select items, choose **Copy** or **Cut**, open the destination folder, and choose **Paste here**. The confirmation dialog shows the destination. Expand **Files and folders** to review the names of the items you’re about to copy or move. The list starts collapsed, uses separate icons for files and folders, and scrolls when it contains many items. Select the heading again to collapse it. You can also choose whether to overwrite or skip existing files. Copy operations can also add only new files and folders. When the selection contains only files, you can include transfer seed sidecars. The usual Ctrl/Cmd+C, X, and V shortcuts also work in the file workspace.
- **Work with previews and shares.** The three-dot button in a file preview opens the same action menu as the file list, with actions based on file type and permissions. Public share pages use the full content area and hide the file tree.
- **Browse inside archives.** Open a supported archive to browse folders and preview files inside it. The main header and its three-dot menu always refer to the archive file itself. Right-click a file inside the archive to download it or copy its download link. Extract an entry before renaming it.
- **Open administration.** Choose **Manage** in the file sidebar. The administration header sizes the brand area to fit the logo and site name. The name stays on one line when space permits and wraps in full on narrow screens.

## BUILD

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

## LICENSE

MIT

## CREDITS

[OpenList](https://github.com/OpenListTeam/OpenList) is a resilient, community-driven fork of [AList](https://github.com/AlistGo/alist) — built to defend open source against trust-based attacks.
