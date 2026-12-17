import { createEffect, on, onCleanup } from "solid-js"
import { useRouter, useT } from "~/hooks"
import { objStore } from "~/store"
import { pathJoin, standardizePath } from "~/utils"

export type Transfer = {
  mode: "copy" | "move"
  source: string
  items: { name: string; directory: boolean }[]
}

const dragType = "application/x-openlist-selection"
const rowSelector =
  "#file-workspace-panel > .obj-box .viselect-container .viselect-item[data-index]"

export function useDragMove(options: {
  enabled: () => boolean
  snapshot: () => Transfer
  invalidTarget: (entry: Transfer, path: string) => boolean
  move: (entry: Transfer, path: string) => void
}) {
  const { pathname } = useRouter()
  const t = useT()
  let entry: Transfer | undefined
  let highlighted: HTMLElement | undefined
  let expandTimer: number | undefined
  const highlight = (node?: HTMLElement) => {
    if (node === highlighted) return
    clearTimeout(expandTimer)
    highlighted?.classList.remove("file-move-target")
    highlighted = node
    node?.classList.add("file-move-target")
    const toggle = node?.querySelector<HTMLButtonElement>(
      '.tree-toggle[aria-expanded="false"]',
    )
    if (toggle) {
      expandTimer = window.setTimeout(() => {
        if (toggle.getAttribute("aria-expanded") === "false") toggle.click()
      }, 650)
    }
  }
  const reset = () => {
    entry = undefined
    highlight()
  }
  createEffect(on(pathname, reset))
  const start = (event: DragEvent) => {
    const row = (event.target as Element).closest<HTMLElement>(rowSelector)
    if (!row || !row.draggable) return
    const data = event.dataTransfer
    if (
      !data ||
      !options.enabled() ||
      !objStore.objs[Number(row.dataset.index)]?.selected
    ) {
      event.preventDefault()
      return
    }
    entry = options.snapshot()
    // Never expose file paths or the underlying anchor URL to external drops.
    data.clearData()
    data.effectAllowed = "move"
    data.setData(dragType, "move")
    const badge = document.createElement("div")
    badge.className = "file-move-badge"
    badge.textContent = t("home.toolbar.move") + " · " + entry.items.length
    document.body.append(badge)
    data.setDragImage(badge, 12, 12)
    requestAnimationFrame(() => badge.remove())
  }
  const handle = (event: DragEvent) => {
    const data = event.dataTransfer
    if (!entry || !data?.types.includes(dragType)) return
    event.preventDefault()
    const element = (event.target as Element).closest<HTMLElement>(
      rowSelector +
        ", .file-sidebar [data-move-path], .drive-content > .nav [data-move-path]",
    )
    const item =
      element?.dataset.index !== undefined
        ? objStore.objs[Number(element.dataset.index)]
        : undefined
    const path = item?.is_dir
      ? pathJoin(entry.source, item.name)
      : element?.dataset.movePath
    const target =
      path &&
      options.enabled() &&
      entry.source === standardizePath(pathname()) &&
      !options.invalidTarget(entry, path)
        ? path
        : undefined
    data.dropEffect = target ? "move" : "none"
    if (event.type === "drop") {
      const selection = entry
      reset()
      if (target) options.move(selection, target)
    } else {
      highlight(target && element ? element : undefined)
    }
  }
  const leave = (event: DragEvent) => {
    if (
      highlighted &&
      !highlighted.contains(event.relatedTarget as Node | null)
    )
      highlight()
  }
  const controller = new AbortController()
  const listener = { signal: controller.signal, capture: true }
  document.addEventListener("dragstart", start, listener)
  document.addEventListener("dragover", handle, listener)
  document.addEventListener("dragleave", leave, listener)
  document.addEventListener("drop", handle, listener)
  document.addEventListener("dragend", reset, listener)
  onCleanup(() => {
    reset()
    controller.abort()
  })
}
