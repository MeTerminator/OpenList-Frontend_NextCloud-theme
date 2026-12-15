import { useRouter } from "./useRouter"
import { bus, encodePath, standardizePath } from "~/utils"

export type FileTabTarget = "current" | "new" | "reuse"

// Paths are decoded and relative to the OpenList root, without the deployment base.
function openTab(path: string, reuse = false) {
  bus.emit("open-file-tab", { path: standardizePath(path), reuse })
}

export function folderTabEvents(path: () => string | undefined) {
  const handle = (event: MouseEvent) => {
    if (event.button !== 1 || event.defaultPrevented) return
    const control = (event.target as Element).closest("button, input, label")
    if (control && control !== event.currentTarget) return
    const folder = path()
    if (!folder) return
    // Suppress autoscroll on press and the browser's new tab on release.
    event.preventDefault()
    if (event.type === "auxclick") openTab(folder)
  }
  return { onMouseDown: handle, onAuxClick: handle }
}

export function useFileTabs() {
  const { to } = useRouter()
  const openPath = (path: string, target: FileTabTarget = "current") => {
    if (
      typeof path !== "string" ||
      !path.startsWith("/") ||
      path.startsWith("//")
    )
      return false
    if (target === "current") {
      to(encodePath(standardizePath(path), true))
    } else if (target === "new" || target === "reuse") {
      openTab(path, target === "reuse")
    } else {
      return false
    }
    return true
  }
  return { openPath }
}
