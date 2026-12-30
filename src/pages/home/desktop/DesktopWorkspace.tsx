import { For, Show, createSignal, onCleanup, onMount } from "solid-js"
import { TbFolderPlus } from "solid-icons/tb"
import { useRouter, useT } from "~/hooks"
import { pathDir, standardizePath } from "~/utils"
import Upload, { type UploadHandle } from "../uploads/Upload"
import { DesktopContextMenu } from "./DesktopContextMenu"
import { DesktopDock } from "./DesktopDock"
import { DesktopModals } from "./DesktopModals"
import { DesktopWindow } from "./DesktopWindow"
import {
  activeWindow,
  activeWindowId,
  ensureInitialWindow,
  getActiveTab,
  isWindowInteracting,
  openWindow,
  refreshPaths,
  setDesktopDrag,
  setDesktopMode,
  windowHandlers,
  windows,
} from "./store"
import "./desktop.css"

export default function DesktopWorkspace() {
  const t = useT()
  const { pathname, to } = useRouter()
  const [uploadStatus, setUploadStatus] = createSignal({
    total: 0,
    active: 0,
    done: 0,
    open: false,
  })
  let uploadHandle: UploadHandle | undefined

  const resolveUploadFolder = () => {
    const active = activeWindow()
    const tab = getActiveTab(active)
    if (tab && tab.writable) return standardizePath(tab.path)
    if (tab)
      return tab.isDir ? standardizePath(tab.path) : pathDir(tab.path) || "/"
    for (const w of windows) {
      const wt = getActiveTab(w)
      if (wt && wt.writable) return standardizePath(wt.path)
    }
    return "/"
  }

  const hasWritableFolder = () => {
    const active = activeWindow()
    const tab = getActiveTab(active)
    if (tab?.writable) return true
    return windows.some((w) => getActiveTab(w)?.writable)
  }

  onMount(() => {
    ensureInitialWindow(pathname())

    const onDragEnd = () => setDesktopDrag(undefined)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return
      if (
        (e.target as HTMLElement)?.closest?.(
          'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="textbox"]',
        ) ||
        document.querySelector('[role="dialog"]')
      ) {
        return
      }
      const winId = activeWindowId()
      const handler = winId ? windowHandlers.get(winId) : undefined
      if (!handler) return

      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()

      if (mod && !e.shiftKey && !e.altKey) {
        if (key === "c") {
          handler.copy()
        } else if (key === "x") {
          handler.cut()
        } else if (key === "v") {
          e.preventDefault()
          handler.paste()
        } else if (key === "a") {
          e.preventDefault()
          handler.selectAll()
        } else if (key === "k") {
          e.preventDefault()
          handler.search()
        }
        return
      }
      if (e.key === "F2") {
        e.preventDefault()
        handler.renameSelected()
      } else if (e.key === "Delete") {
        handler.deleteSelected()
      } else if (e.key === "Enter") {
        handler.openSelected()
      } else if (e.key === "Escape") {
        handler.clearSelection()
      }
    }

    window.addEventListener("dragend", onDragEnd)
    document.addEventListener("keydown", onKeyDown)
    onCleanup(() => {
      window.removeEventListener("dragend", onDragEnd)
      document.removeEventListener("keydown", onKeyDown)
    })
  })

  return (
    <>
      <DesktopDock
        uploadStatus={uploadStatus()}
        onToggleUpload={() => uploadHandle?.toggle()}
        onExitDesktop={() => setDesktopMode(false)}
        onNavigateGlobal={(path) => to(path)}
      />

      <div
        class="desktop-canvas"
        classList={{ "is-interacting": isWindowInteracting() }}
      >
        <Show when={windows.length === 0}>
          <div class="desktop-empty-canvas">
            <p>{t("home.desktop.window_empty_hint")}</p>
            <button
              type="button"
              class="desktop-tool-btn primary"
              onClick={() => openWindow("/")}
            >
              <TbFolderPlus />
              <span>{t("home.desktop.new_window")}</span>
            </button>
          </div>
        </Show>

        <For each={windows}>
          {(win) => (
            <DesktopWindow
              win={win}
              onUpload={(folder) => uploadHandle?.open(folder)}
              onDropUpload={(files, folder) =>
                uploadHandle?.submitFiles(files, folder)
              }
            />
          )}
        </For>
      </div>

      <Upload
        enabled={hasWritableFolder()}
        folder={resolveUploadFolder}
        onUploaded={(folder) => refreshPaths([folder])}
        onStatusChange={setUploadStatus}
        register={(h) => {
          uploadHandle = h
        }}
        disableGlobalDrop
      />

      <DesktopContextMenu />
      <DesktopModals />
    </>
  )
}
