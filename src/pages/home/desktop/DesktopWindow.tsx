import { For, Show, createMemo, createSignal } from "solid-js"
import {
  TbCopy,
  TbFile,
  TbFolder,
  TbMinus,
  TbPlus,
  TbSquare,
  TbX,
} from "solid-icons/tb"
import { useT } from "~/hooks"
import { userCan } from "~/store"
import { pathDir, standardizePath } from "~/utils"
import { DesktopFileView } from "./DesktopFileView"
import { DesktopWindowTree } from "./DesktopWindowTree"
import {
  DESKTOP_DRAG_MIME,
  DESKTOP_MIN_HEIGHT,
  DESKTOP_MIN_WIDTH,
  type DesktopWindowState,
  activateTab,
  activeWindowId,
  addTab,
  canvasBounds,
  closeTab,
  closeWindow,
  desktopDrag,
  executeDesktopTransfer,
  focusWindow,
  getActiveTab,
  getWindowZIndex,
  invalidTransferTarget,
  minimizeWindow,
  moveWindow,
  navigateTab,
  reorderTab,
  resizeWindow,
  setDesktopDrag,
  setIsWindowInteracting,
  setPendingDrop,
  setSidebarWidth,
  toggleMaximizeWindow,
} from "./store"

const RESIZE_DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const
type ResizeDir = (typeof RESIZE_DIRS)[number]

export function DesktopWindow(props: {
  win: DesktopWindowState
  onUpload: (folder: string) => void
  onDropUpload: (files: Promise<File[]>, folder: string) => void
}) {
  const t = useT()
  const activeTab = createMemo(() => getActiveTab(props.win))
  const isActive = () =>
    activeWindowId() === props.win.id && !props.win.minimized
  const currentDir = () => {
    const tab = activeTab()
    if (!tab) return "/"
    return tab.isDir ? standardizePath(tab.path) : pathDir(tab.path) || "/"
  }

  const [dragTabIdx, setDragTabIdx] = createSignal<number>()
  const [insertTabIdx, setInsertTabIdx] = createSignal<number>()
  const [dropTabId, setDropTabId] = createSignal<number>()

  const tabLabel = (path: string) => {
    const p = standardizePath(path)
    return p === "/"
      ? t("home.workspace.all_files")
      : p.split("/").filter(Boolean).pop() || p
  }

  // Window move via titlebar drag
  const startMove = (event: PointerEvent) => {
    if (event.button !== 0) return
    if ((event.target as Element).closest("button, .desktop-tab")) return
    event.preventDefault()
    focusWindow(props.win.id)

    let startX = event.clientX
    let startY = event.clientY
    let originX = props.win.x
    let originY = props.win.y

    if (props.win.maximized) {
      const bounds = canvasBounds()
      const nextX = Math.min(
        Math.max(0, Math.round(event.clientX - 56 - props.win.width / 2)),
        Math.max(0, bounds.width - props.win.width),
      )
      originX = nextX
      originY = 0
      toggleMaximizeWindow(props.win.id)
      moveWindow(props.win.id, originX, originY)
    }

    setIsWindowInteracting(true)
    const onMove = (e: PointerEvent) => {
      moveWindow(
        props.win.id,
        originX + (e.clientX - startX),
        originY + (e.clientY - startY),
      )
    }
    const onUp = () => {
      setIsWindowInteracting(false)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  // 8-direction window resize
  const startResize = (event: PointerEvent, dir: ResizeDir) => {
    if (event.button !== 0 || props.win.maximized) return
    event.preventDefault()
    event.stopPropagation()
    focusWindow(props.win.id)
    setIsWindowInteracting(true)

    const startX = event.clientX
    const startY = event.clientY
    const startRect = {
      x: props.win.x,
      y: props.win.y,
      width: props.win.width,
      height: props.win.height,
    }
    const bounds = canvasBounds()

    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - startX
      const dy = e.clientY - startY
      let { x, y, width, height } = startRect

      if (dir.includes("e")) {
        width = Math.min(
          Math.max(DESKTOP_MIN_WIDTH, startRect.width + dx),
          bounds.width - startRect.x,
        )
      }
      if (dir.includes("s")) {
        height = Math.min(
          Math.max(DESKTOP_MIN_HEIGHT, startRect.height + dy),
          bounds.height - startRect.y,
        )
      }
      if (dir.includes("w")) {
        const nextW = Math.min(
          Math.max(DESKTOP_MIN_WIDTH, startRect.width - dx),
          startRect.x + startRect.width,
        )
        x = startRect.x + (startRect.width - nextW)
        width = nextW
      }
      if (dir.includes("n")) {
        const nextH = Math.min(
          Math.max(DESKTOP_MIN_HEIGHT, startRect.height - dy),
          startRect.y + startRect.height,
        )
        y = Math.max(0, startRect.y + (startRect.height - nextH))
        height = startRect.y + startRect.height - y
      }
      resizeWindow(props.win.id, { x, y, width, height })
    }

    const onUp = () => {
      setIsWindowInteracting(false)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  // Sidebar width splitter resize
  const startSplitResize = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = props.win.sidebarWidth
    setIsWindowInteracting(true)
    const onMove = (e: PointerEvent) => {
      setSidebarWidth(props.win.id, startWidth + (e.clientX - startX))
    }
    const onUp = () => {
      setIsWindowInteracting(false)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  return (
    <section
      class="desktop-window"
      classList={{
        active: isActive(),
        minimized: props.win.minimized,
        maximized: props.win.maximized,
      }}
      style={
        props.win.maximized
          ? { "z-index": String(getWindowZIndex(props.win.id)) }
          : {
              left: `${props.win.x}px`,
              top: `${props.win.y}px`,
              width: `${props.win.width}px`,
              height: `${props.win.height}px`,
              "z-index": String(getWindowZIndex(props.win.id)),
            }
      }
      aria-label={`${t("home.desktop.file_manager")} #${props.win.number}`}
      onPointerDown={() => focusWindow(props.win.id)}
    >
      {/* Top Window Bar: Tabs + drag spacer + Window Controls */}
      <header
        class="desktop-window-bar"
        onPointerDown={startMove}
        onDblClick={(e) => {
          if ((e.target as Element).closest("button, .desktop-tab")) return
          toggleMaximizeWindow(props.win.id)
        }}
      >
        <div
          class="desktop-tab-list"
          role="tablist"
          onDragOver={(e) => {
            if (dragTabIdx() === undefined) return
            e.preventDefault()
            const list = e.currentTarget
            const idx = Array.from(list.children).findIndex((el) => {
              const r = el.getBoundingClientRect()
              return e.clientX < r.left + r.width / 2
            })
            setInsertTabIdx(idx < 0 ? props.win.tabs.length : idx)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setInsertTabIdx(undefined)
            }
          }}
          onDrop={(e) => {
            const from = dragTabIdx()
            const to = insertTabIdx()
            setDragTabIdx(undefined)
            setInsertTabIdx(undefined)
            if (from === undefined || to === undefined) return
            e.preventDefault()
            reorderTab(props.win.id, from, to)
          }}
        >
          <For each={props.win.tabs}>
            {(tab, index) => {
              const selected = () => props.win.activeTabId === tab.id
              return (
                <div
                  class="desktop-tab"
                  classList={{
                    active: selected(),
                    "insert-before": insertTabIdx() === index(),
                    "insert-after":
                      insertTabIdx() === props.win.tabs.length &&
                      index() === props.win.tabs.length - 1,
                    "file-move-target": dropTabId() === tab.id,
                  }}
                  role="tab"
                  aria-selected={selected()}
                  title={tab.path}
                  draggable={props.win.tabs.length > 1}
                  onDragStart={(e) => {
                    if (!e.dataTransfer) return
                    e.dataTransfer.effectAllowed = "move"
                    e.dataTransfer.setData(
                      "application/x-openlist-desktop-tab",
                      String(tab.id),
                    )
                    setDragTabIdx(index())
                  }}
                  onDragEnd={() => {
                    setDragTabIdx(undefined)
                    setInsertTabIdx(undefined)
                  }}
                  onDragOver={(e) => {
                    if (
                      tab.isDir &&
                      e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME)
                    ) {
                      const drag = desktopDrag()
                      if (
                        drag &&
                        !invalidTransferTarget(
                          {
                            mode: "move",
                            source: drag.source,
                            items: drag.items,
                          },
                          tab.path,
                        )
                      ) {
                        e.preventDefault()
                        e.stopPropagation()
                        e.dataTransfer.dropEffect = e.altKey ? "copy" : "move"
                        setDropTabId(tab.id)
                      }
                    }
                  }}
                  onDragLeave={() => {
                    if (dropTabId() === tab.id) setDropTabId(undefined)
                  }}
                  onDrop={(e) => {
                    if (
                      tab.isDir &&
                      e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME)
                    ) {
                      const drag = desktopDrag()
                      setDropTabId(undefined)
                      setDesktopDrag(undefined)
                      if (
                        !drag ||
                        invalidTransferTarget(
                          {
                            mode: "move",
                            source: drag.source,
                            items: drag.items,
                          },
                          tab.path,
                        )
                      )
                        return
                      e.preventDefault()
                      e.stopPropagation()
                      if (e.altKey) {
                        if (userCan("copy")) {
                          void executeDesktopTransfer(
                            {
                              mode: "copy",
                              source: drag.source,
                              items: drag.items,
                            },
                            tab.path,
                          )
                        }
                      } else if (e.shiftKey) {
                        if (userCan("move")) {
                          void executeDesktopTransfer(
                            {
                              mode: "move",
                              source: drag.source,
                              items: drag.items,
                            },
                            tab.path,
                          )
                        }
                      } else {
                        setPendingDrop({
                          source: drag.source,
                          target: standardizePath(tab.path),
                          items: drag.items,
                        })
                      }
                    }
                  }}
                  onClick={() => activateTab(props.win.id, tab.id)}
                  onMouseDown={(e) => {
                    if (e.button === 1) e.preventDefault()
                  }}
                  onAuxClick={(e) => {
                    if (e.button === 1 && props.win.tabs.length > 1) {
                      e.preventDefault()
                      e.stopPropagation()
                      closeTab(props.win.id, tab.id)
                    }
                  }}
                >
                  <Show when={tab.isDir} fallback={<TbFile />}>
                    <TbFolder />
                  </Show>
                  <span>{tabLabel(tab.path)}</span>
                  <Show when={props.win.tabs.length > 1}>
                    <button
                      type="button"
                      class="desktop-tab-close"
                      aria-label={t("home.workspace.close_tab")}
                      onClick={(e) => {
                        e.stopPropagation()
                        closeTab(props.win.id, tab.id)
                      }}
                    >
                      <TbX />
                    </button>
                  </Show>
                </div>
              )
            }}
          </For>
        </div>

        <button
          type="button"
          class="desktop-tab-add"
          title={t("home.workspace.new_tab")}
          aria-label={t("home.workspace.new_tab")}
          onClick={() => addTab(props.win.id, currentDir(), true)}
        >
          <TbPlus />
        </button>

        <div class="desktop-bar-spacer" />

        <div class="desktop-window-controls">
          <button
            type="button"
            class="desktop-win-ctrl"
            title={t("home.desktop.minimize")}
            aria-label={t("home.desktop.minimize")}
            onClick={(e) => {
              e.stopPropagation()
              minimizeWindow(props.win.id)
            }}
          >
            <TbMinus />
          </button>
          <button
            type="button"
            class="desktop-win-ctrl"
            title={t(
              props.win.maximized
                ? "home.desktop.restore"
                : "home.desktop.maximize",
            )}
            aria-label={t(
              props.win.maximized
                ? "home.desktop.restore"
                : "home.desktop.maximize",
            )}
            onClick={(e) => {
              e.stopPropagation()
              toggleMaximizeWindow(props.win.id)
            }}
          >
            <Show when={props.win.maximized} fallback={<TbSquare />}>
              <TbCopy />
            </Show>
          </button>
          <button
            type="button"
            class="desktop-win-ctrl close"
            title={t("home.desktop.close")}
            aria-label={t("home.desktop.close")}
            onClick={(e) => {
              e.stopPropagation()
              closeWindow(props.win.id)
            }}
          >
            <TbX />
          </button>
        </div>
      </header>

      {/* Split Window Body */}
      <div class="desktop-window-body">
        <DesktopWindowTree
          width={props.win.sidebarWidth}
          currentDir={currentDir()}
          onOpenPath={(p, target) => {
            const tab = activeTab()
            if (!tab) return
            if (target === "new") addTab(props.win.id, p, true)
            else navigateTab(props.win.id, tab.id, p)
          }}
        />
        <div
          class="desktop-splitter"
          role="separator"
          aria-orientation="vertical"
          onPointerDown={startSplitResize}
        />
        <Show when={activeTab()}>
          {(tab) => (
            <DesktopFileView
              win={props.win}
              tab={tab()}
              onUpload={props.onUpload}
              onDropUpload={props.onDropUpload}
            />
          )}
        </Show>
      </div>

      {/* 8-direction resize handles */}
      <Show when={!props.win.maximized}>
        <For each={RESIZE_DIRS}>
          {(dir) => (
            <div
              class={`desktop-resize-handle ${dir}`}
              onPointerDown={(e) => startResize(e, dir)}
            />
          )}
        </For>
      </Show>
    </section>
  )
}
