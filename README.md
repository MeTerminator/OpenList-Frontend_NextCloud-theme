# OpenList (frontend)

![License MIT](https://img.shields.io/badge/license-MIT-green)
[![GitHub package.json version](https://img.shields.io/github/package-json/v/OpenListTeam/OpenList-Frontend)](./package.json)
[![NPM Version](https://img.shields.io/npm/v/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)
[![NPM Downloads](https://img.shields.io/npm/dw/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)
[![NPM Last Update](https://img.shields.io/npm/last-update/%40openlist-frontend%2Fopenlist-frontend)](https://www.npmjs.com/package/@openlist-frontend/openlist-frontend)

OpenList’s file workspace brings directory browsing, file previews, and common file operations into one view. The file browser and administration pages share a visual style inspired by Nextcloud.

## Working with files

- **Browse in tabs.** Use the arrows in the sidebar tree to expand folders. Select a folder or file name to open it in a new workspace tab. On small screens, use the file tree button to show or hide the sidebar.
- **Create and organize.** The folder toolbar provides upload, new file, and new folder actions when you have write access. Use the adjacent icons to refresh the directory or toggle selection checkboxes.
- **Select multiple items.** Drag from an empty part of the file area, including the space below the last row. The bottom toolbar shows the available actions. Hover over an icon or focus it with the keyboard to reveal its label.
- **Copy or move across tabs.** Select items, choose **Copy** or **Cut**, open the destination folder, and choose **Paste here**. The confirmation dialog shows the destination and lets you overwrite or skip existing files. Copy operations can also add only new files and folders. When the selection contains only files, you can include transfer seed sidecars. The usual Ctrl/Cmd+C, X, and V shortcuts also work in the file workspace.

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
