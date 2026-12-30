import { createStorageSignal } from "@solid-primitives/storage"
import { createMemo, createSignal } from "solid-js"
import { createStore } from "solid-js/store"
import { HistoryMap, userCan } from "~/store"
import type { Obj, StoreObj } from "~/types"
import {
  bus,
  encodePath,
  fsCopy,
  fsMove,
  handleRespWithNotifySuccess,
  pathJoin,
  standardizePath,
} from "~/utils"
import type { Transfer } from "../useDragMove"

export const DESKTOP_DOCK_WIDTH = 56
export const DESKTOP_MIN_WIDTH = 560
export const DESKTOP_MIN_HEIGHT = 360
export const DESKTOP_DRAG_MIME = "application/x-openlist-desktop-drag"

const [_desktopMode, _setDesktopMode] = createStorageSignal(
  "openlist-desktop-mode",
  "false",
)

export const desktopMode = () => _desktopMode() === "true"
export const setDesktopMode = (value: boolean) =>
  _setDesktopMode(value ? "true" : "false")

export interface DesktopTab {
  id: number
  path: string
  preview?: string
  history: string[]
  historyIndex: number
  writable: boolean
  isDir: boolean
}

export interface DesktopWindowState {
  id: string
  number: number
  x: number
  y: number
  width: number
  height: number
  minimized: boolean
  maximized: boolean
  sidebarWidth: number
  tabs: DesktopTab[]
  activeTabId: number
}

export interface DesktopDragPayload {
  sourceWindowId: string
  source: string
  items: { name: string; directory: boolean }[]
}

export interface PendingDrop {
  source: string
  target: string
  items: { name: string; directory: boolean }[]
}

export type DesktopModalRequest =
  | { type: "mkdir"; windowId: string; dir: string }
  | { type: "new_file"; windowId: string; dir: string }
  | {
      type: "rename"
      windowId: string
      dir: string
      item: Obj
      isFileView?: boolean
      tabId?: number
    }
  | {
      type: "delete"
      windowId: string
      dir: string
      items: Obj[]
      isFileView?: boolean
      tabId?: number
    }
  | { type: "share"; windowId: string; dir: string; items: Obj[] }
  | { type: "paste"; target: string }
  | { type: "search"; windowId: string; tabId: number; dir: string }

export interface DesktopContextMenuState {
  x: number
  y: number
  windowId: string
  tabId: number
  dir: string
  writable: boolean
  items: StoreObj[]
  targetItem?: StoreObj
  onRefresh: () => void
  onSelectAll: () => void
  onUpload: () => void
}

export interface DesktopWindowHandler {
  copy: () => void
  cut: () => void
  paste: () => void
  selectAll: () => void
  openSelected: () => void
  renameSelected: () => void
  deleteSelected: () => void
  clearSelection: () => void
  search: () => void
}

let windowSeq = 0
let tabSeq = 1

export const [windows, setWindows] = createStore<DesktopWindowState[]>([])
export const [zOrder, setZOrder] = createSignal<string[]>([])
export const [isWindowInteracting, setIsWindowInteracting] = createSignal(false)

export const canvasBounds = () => ({
  width: Math.max(DESKTOP_MIN_WIDTH, window.innerWidth - DESKTOP_DOCK_WIDTH),
  height: Math.max(DESKTOP_MIN_HEIGHT, window.innerHeight),
})

export const clampRect = (
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const bounds = canvasBounds()
  const w = Math.min(Math.max(DESKTOP_MIN_WIDTH, width), bounds.width)
  const h = Math.min(Math.max(DESKTOP_MIN_HEIGHT, height), bounds.height)
  const cx = Math.min(Math.max(0, x), Math.max(0, bounds.width - w))
  const cy = Math.min(Math.max(0, y), Math.max(0, bounds.height - h))
  return { x: cx, y: cy, width: w, height: h }
}

export const activeWindowId = createMemo(() => {
  const order = zOrder()
  for (let i = order.length - 1; i >= 0; i--) {
    const win = windows.find((w) => w.id === order[i])
    if (win && !win.minimized) return win.id
  }
  return undefined
})

export const activeWindow = createMemo(() => {
  const id = activeWindowId()
  if (!id) return undefined
  return windows.find((w) => w.id === id)
})

export const getWindowZIndex = (id: string) => {
  const idx = zOrder().indexOf(id)
  return 10 + (idx < 0 ? 0 : idx)
}

export const getActiveTab = (win: DesktopWindowState | undefined) => {
  if (!win) return undefined
  return win.tabs.find((t) => t.id === win.activeTabId) ?? win.tabs[0]
}

const makeTab = (path: string): DesktopTab => {
  const normalized = standardizePath(path || "/")
  return {
    id: ++tabSeq,
    path: normalized,
    history: [normalized],
    historyIndex: 0,
    writable: false,
    isDir: true,
  }
}

export const openWindow = (initialPath = "/") => {
  const bounds = canvasBounds()
  const number = ++windowSeq
  const id = `win-${number}-${Date.now()}`
  const width = Math.min(1040, Math.max(DESKTOP_MIN_WIDTH, bounds.width - 80))
  const height = Math.min(680, Math.max(DESKTOP_MIN_HEIGHT, bounds.height - 64))
  const offset = (windows.length % 6) * 28
  const startX = Math.max(
    16,
    Math.round((bounds.width - width) / 2 - 42 + offset),
  )
  const startY = Math.max(
    16,
    Math.round((bounds.height - height) / 2 - 42 + offset),
  )
  const rect = clampRect(startX, startY, width, height)
  const tab = makeTab(initialPath)
  const win: DesktopWindowState = {
    id,
    number,
    ...rect,
    minimized: false,
    maximized: false,
    sidebarWidth: 216,
    tabs: [tab],
    activeTabId: tab.id,
  }
  setWindows(windows.length, win)
  setZOrder((prev) => [...prev, id])
  return id
}

export const ensureInitialWindow = (initialPath = "/") => {
  if (windows.length === 0) {
    openWindow(initialPath)
  }
}

export const focusWindow = (id: string) => {
  const idx = windows.findIndex((w) => w.id === id)
  if (idx < 0) return
  if (windows[idx].minimized) {
    setWindows(idx, "minimized", false)
  }
  setZOrder((prev) => {
    if (prev[prev.length - 1] === id) return prev
    return [...prev.filter((item) => item !== id), id]
  })
}

export const minimizeWindow = (id: string) => {
  const idx = windows.findIndex((w) => w.id === id)
  if (idx < 0) return
  setWindows(idx, "minimized", true)
}

export const toggleDockWindow = (id: string) => {
  const win = windows.find((w) => w.id === id)
  if (!win) return
  if (activeWindowId() === id && !win.minimized) {
    minimizeWindow(id)
  } else {
    focusWindow(id)
  }
}

export const toggleMaximizeWindow = (id: string) => {
  const idx = windows.findIndex((w) => w.id === id)
  if (idx < 0) return
  setWindows(idx, "maximized", (m) => !m)
  focusWindow(id)
}

export const closeWindow = (id: string) => {
  setWindows((prev) => prev.filter((w) => w.id !== id))
  setZOrder((prev) => prev.filter((item) => item !== id))
  windowHandlers.delete(id)
}

export const moveWindow = (id: string, x: number, y: number) => {
  const idx = windows.findIndex((w) => w.id === id)
  if (idx < 0) return
  const bounds = canvasBounds()
  const w = windows[idx]
  const cx = Math.min(Math.max(-w.width + 120, x), bounds.width - 80)
  const cy = Math.min(Math.max(0, y), bounds.height - 44)
  setWindows(idx, { x: cx, y: cy })
}

export const resizeWindow = (
  id: string,
  rect: { x: number; y: number; width: number; height: number },
) => {
  const idx = windows.findIndex((w) => w.id === id)
  if (idx < 0) return
  setWindows(idx, rect)
}

export const setSidebarWidth = (id: string, width: number) => {
  const idx = windows.findIndex((w) => w.id === id)
  if (idx < 0) return
  setWindows(idx, "sidebarWidth", Math.min(360, Math.max(150, width)))
}

export const addTab = (winId: string, path = "/", activate = true) => {
  const idx = windows.findIndex((w) => w.id === winId)
  if (idx < 0) return undefined
  const tab = makeTab(path)
  setWindows(idx, "tabs", (tabs) => [...tabs, tab])
  if (activate) setWindows(idx, "activeTabId", tab.id)
  focusWindow(winId)
  return tab.id
}

export const closeTab = (winId: string, tabId: number) => {
  const idx = windows.findIndex((w) => w.id === winId)
  if (idx < 0) return
  const tabs = windows[idx].tabs
  if (tabs.length <= 1) return
  const pos = tabs.findIndex((t) => t.id === tabId)
  if (pos < 0) return
  const nextTabs = tabs.filter((t) => t.id !== tabId)
  const activeId = windows[idx].activeTabId
  setWindows(idx, "tabs", nextTabs)
  if (activeId === tabId) {
    const next = nextTabs[pos] ?? nextTabs[pos - 1] ?? nextTabs[0]
    if (next) setWindows(idx, "activeTabId", next.id)
  }
}

export const activateTab = (winId: string, tabId: number) => {
  const idx = windows.findIndex((w) => w.id === winId)
  if (idx < 0) return
  if (windows[idx].tabs.some((t) => t.id === tabId)) {
    setWindows(idx, "activeTabId", tabId)
  }
}

export const reorderTab = (winId: string, from: number, to: number) => {
  const idx = windows.findIndex((w) => w.id === winId)
  if (idx < 0) return
  const tabs = windows[idx].tabs
  if (from < 0 || from >= tabs.length || to < 0 || to > tabs.length) return
  if (from === to || from + 1 === to) return
  const next = tabs.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to > from ? to - 1 : to, 0, moved)
  setWindows(idx, "tabs", next)
}

export const navigateTab = (
  winId: string,
  tabId: number,
  path: string,
  options?: { preview?: string; replace?: boolean },
) => {
  const winIdx = windows.findIndex((w) => w.id === winId)
  if (winIdx < 0) return
  const tabIdx = windows[winIdx].tabs.findIndex((t) => t.id === tabId)
  if (tabIdx < 0) return
  const target = standardizePath(path || "/")
  const current = windows[winIdx].tabs[tabIdx]
  if (current.path === target && !options?.replace) {
    if (options?.preview !== undefined) {
      setWindows(winIdx, "tabs", tabIdx, "preview", options.preview)
    }
    return
  }
  if (options?.replace) {
    const nextHistory = current.history.slice()
    nextHistory[current.historyIndex] = target
    setWindows(winIdx, "tabs", tabIdx, {
      path: target,
      preview: options.preview,
      history: nextHistory,
    })
  } else {
    const truncated = current.history.slice(0, current.historyIndex + 1)
    truncated.push(target)
    setWindows(winIdx, "tabs", tabIdx, {
      path: target,
      preview: options?.preview,
      history: truncated,
      historyIndex: truncated.length - 1,
    })
  }
}

export const goBack = (winId: string, tabId: number) => {
  const winIdx = windows.findIndex((w) => w.id === winId)
  if (winIdx < 0) return
  const tabIdx = windows[winIdx].tabs.findIndex((t) => t.id === tabId)
  if (tabIdx < 0) return
  const tab = windows[winIdx].tabs[tabIdx]
  if (tab.historyIndex <= 0) return
  const nextIndex = tab.historyIndex - 1
  setWindows(winIdx, "tabs", tabIdx, {
    historyIndex: nextIndex,
    path: tab.history[nextIndex],
    preview: undefined,
  })
}

export const goForward = (winId: string, tabId: number) => {
  const winIdx = windows.findIndex((w) => w.id === winId)
  if (winIdx < 0) return
  const tabIdx = windows[winIdx].tabs.findIndex((t) => t.id === tabId)
  if (tabIdx < 0) return
  const tab = windows[winIdx].tabs[tabIdx]
  if (tab.historyIndex >= tab.history.length - 1) return
  const nextIndex = tab.historyIndex + 1
  setWindows(winIdx, "tabs", tabIdx, {
    historyIndex: nextIndex,
    path: tab.history[nextIndex],
    preview: undefined,
  })
}

export const setTabMeta = (
  winId: string,
  tabId: number,
  meta: { writable?: boolean; isDir?: boolean; preview?: string },
) => {
  const winIdx = windows.findIndex((w) => w.id === winId)
  if (winIdx < 0) return
  const tabIdx = windows[winIdx].tabs.findIndex((t) => t.id === tabId)
  if (tabIdx < 0) return
  setWindows(winIdx, "tabs", tabIdx, meta)
}

export const [dirRevisions, setDirRevisions] = createStore<
  Record<string, number>
>({})

export const refreshPaths = (paths: string[]) => {
  const unique = Array.from(
    new Set(paths.map((p) => standardizePath(p || "/"))),
  )
  if (!unique.length) return
  const encodedDirs = unique.map((p) => encodePath(p))
  for (const key of HistoryMap.keys()) {
    if (encodedDirs.includes(standardizePath(key.split("?")[0]))) {
      HistoryMap.delete(key)
    }
  }
  for (const p of unique) {
    setDirRevisions(p, (v) => (v ?? 0) + 1)
  }
  bus.emit("tree-refresh", unique)
}

export const [desktopClipboard, setDesktopClipboard] = createSignal<
  Transfer | undefined
>()
export const [transferBusy, setTransferBusy] = createSignal(false)

export const invalidTransferTarget = (entry: Transfer, target: string) => {
  const dest = standardizePath(target || "/")
  return (
    entry.source === dest ||
    entry.items.some((o) => {
      const child = standardizePath(pathJoin(entry.source, o.name))
      return o.directory && (dest === child || dest.startsWith(child + "/"))
    })
  )
}

export const stageDesktopClipboard = (
  mode: Transfer["mode"],
  source: string,
  items: { name: string; directory: boolean }[],
) => {
  if (transferBusy() || !userCan(mode) || !items.length) return false
  setDesktopClipboard({
    mode,
    source: standardizePath(source || "/"),
    items,
  })
  return true
}

export const executeDesktopTransfer = async (
  entry: Transfer,
  target: string,
  options?: {
    conflict?: string
    follow?: boolean
    clearClipboardOnMove?: boolean
  },
): Promise<boolean> => {
  const dest = standardizePath(target || "/")
  if (invalidTransferTarget(entry, dest)) return false
  if (!userCan(entry.mode)) return false
  const { conflict = "default", follow = false } = options ?? {}
  const names = entry.items.map((o) => o.name)
  const args = [
    entry.source,
    dest,
    names,
    conflict === "overwrite",
    conflict === "skip",
  ] as const
  let succeeded = false
  setTransferBusy(true)
  try {
    const result =
      entry.mode === "move"
        ? await fsMove(...args, follow)
        : await fsCopy(...args, conflict === "merge", follow)
    handleRespWithNotifySuccess(result, () => {
      succeeded = true
      refreshPaths([entry.source, dest])
      if (options?.clearClipboardOnMove && entry.mode === "move") {
        setDesktopClipboard(undefined)
      }
    })
  } finally {
    setTransferBusy(false)
  }
  return succeeded
}

export const [desktopDrag, setDesktopDrag] = createSignal<
  DesktopDragPayload | undefined
>()
export const [pendingDrop, setPendingDrop] = createSignal<
  PendingDrop | undefined
>()

export const [desktopModal, setDesktopModal] = createSignal<
  DesktopModalRequest | undefined
>()
export const [desktopMenu, setDesktopMenu] = createSignal<
  DesktopContextMenuState | undefined
>()

export const windowHandlers = new Map<string, DesktopWindowHandler>()
