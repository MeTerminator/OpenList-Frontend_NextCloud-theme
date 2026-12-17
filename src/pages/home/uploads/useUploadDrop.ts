import { createSignal, onCleanup } from "solid-js"
import { traverseFileTree } from "./util"

// Capture native files and directory handles before the drop event returns.
export async function droppedFiles(data: DataTransfer) {
  const files: File[] = []
  const folders: FileSystemEntry[] = []
  const items = Array.from(data.items).filter((item) => item.kind === "file")
  if (!items.length) return Array.from(data.files)
  for (const item of items) {
    const entry = item.webkitGetAsEntry?.()
    if (entry?.isDirectory) folders.push(entry)
    else {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  for (const folder of folders) {
    for (const file of await traverseFileTree(folder)) files.push(file)
  }
  return files
}

export function useUploadDrop(
  enabled: () => boolean,
  accept: (files: Promise<File[]>) => void,
) {
  const [dragging, setDragging] = createSignal(false)
  let expiry: number | undefined
  const reset = () => {
    clearTimeout(expiry)
    setDragging(false)
  }
  const handle = (event: DragEvent) => {
    const data = event.dataTransfer
    if (!data?.types.includes("Files")) return
    if (
      event.defaultPrevented ||
      document.querySelector(
        '[role="dialog"][aria-modal="true"], .hope-modal__content-container',
      )
    ) {
      event.preventDefault()
      reset()
      return
    }
    event.preventDefault()
    if (event.type === "drop") {
      reset()
      if (enabled()) accept(droppedFiles(data))
    } else {
      data.dropEffect = enabled() ? "copy" : "none"
      setDragging(enabled())
      // Native drags can be cancelled without a final dragleave or dragend.
      clearTimeout(expiry)
      expiry = window.setTimeout(reset, 1200)
    }
  }
  const leave = (e: DragEvent) => {
    if (!e.relatedTarget) reset()
  }
  window.addEventListener("dragenter", handle)
  window.addEventListener("dragover", handle)
  window.addEventListener("dragleave", leave)
  window.addEventListener("drop", handle)
  window.addEventListener("dragend", reset)
  window.addEventListener("blur", reset)
  onCleanup(() => {
    clearTimeout(expiry)
    window.removeEventListener("dragenter", handle)
    window.removeEventListener("dragover", handle)
    window.removeEventListener("dragleave", leave)
    window.removeEventListener("drop", handle)
    window.removeEventListener("dragend", reset)
    window.removeEventListener("blur", reset)
  })
  return dragging
}
