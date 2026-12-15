import { useRouter } from "./useRouter"
import { bus, encodePath, standardizePath } from "~/utils"

export type FileTabTarget = "current" | "new" | "reuse"

export function useFileTabs() {
  const { to } = useRouter()
  // Accept decoded, absolute OpenList paths, without the deployment base.
  const openPath = (path: string, target: FileTabTarget = "current") => {
    if (
      typeof path !== "string" ||
      !path.startsWith("/") ||
      path.startsWith("//")
    )
      return false
    path = standardizePath(path)
    if (target === "current") {
      to(encodePath(path, true))
    } else if (target === "new" || target === "reuse") {
      bus.emit("open-file-tab", { path, reuse: target === "reuse" })
    } else {
      return false
    }
    return true
  }
  return { openPath }
}
