import {
  Button,
  Grid,
  HStack,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Progress,
  ProgressIndicator,
  ProgressLabel,
  Text,
  VStack,
} from "@hope-ui/solid"
import lightGallery from "lightgallery"
import type { LightGallery } from "lightgallery/lightgallery"
import lgAutoplay from "lightgallery/plugins/autoplay"
import lgFullscreen from "lightgallery/plugins/fullscreen"
import lgRotate from "lightgallery/plugins/rotate"
import lgThumbnail from "lightgallery/plugins/thumbnail"
import lgZoom from "lightgallery/plugins/zoom"
import "lightgallery/css/lightgallery-bundle.css"
import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
  on,
  onCleanup,
} from "solid-js"
import {
  TbArrowDown,
  TbArrowLeft,
  TbArrowUp,
  TbCheckbox,
  TbChevronLeft,
  TbChevronRight,
  TbClipboard,
  TbClipboardCheck,
  TbCopy,
  TbDots,
  TbDownload,
  TbExternalLink,
  TbFilePlus,
  TbFolder,
  TbFolderPlus,
  TbLayoutGrid,
  TbList,
  TbPhoto,
  TbRefresh,
  TbScissors,
  TbSearch,
  TbTrash,
  TbUpload,
  TbX,
} from "solid-icons/tb"
import {
  CenterLoading,
  Error,
  FullLoading,
  ImageWithError,
  Paginator,
} from "~/components"
import { ViewSelector } from "~/components/ViewSelector"
import { getLinkByDirAndObj, useT, useUtil } from "~/hooks"
import {
  getPagination,
  getSettingBool,
  local,
  password,
  setPassword,
  State,
  userCan,
  type LayoutType,
} from "~/store"
import { nextListSort } from "~/store/list_sort"
import { ObjType, type StoreObj } from "~/types"
import {
  bus,
  encodePath,
  formatDate,
  getFileSize,
  joinBase,
  nearlyFull,
  pathDir,
  pathJoin,
  showDiskUsage,
  standardizePath,
  toReadableUsage,
  usedPercentage,
} from "~/utils"
import { isMobile } from "~/utils/compatibility"
import { CompactPath } from "../CompactPath"
import Password from "../Password"
import { FileGlyph } from "../folder/FileGlyph"
import { ItemCheckbox } from "../folder/helper"
import { droppedFiles } from "../uploads/useUploadDrop"
import { DesktopFilePreview } from "./DesktopFilePreview"
import {
  DESKTOP_DRAG_MIME,
  type DesktopTab,
  type DesktopWindowState,
  addTab,
  desktopClipboard,
  desktopDrag,
  executeDesktopTransfer,
  goBack,
  goForward,
  invalidTransferTarget,
  navigateTab,
  setDesktopClipboard,
  setDesktopDrag,
  setDesktopModal,
  setDesktopMenu,
  setPendingDrop,
  setTabMeta,
  stageDesktopClipboard,
  transferBusy,
  windowHandlers,
} from "./store"
import { createWindowTabData } from "./useWindowTabData"

const viewOptions = [
  { key: "list", icon: TbList },
  { key: "grid", icon: TbLayoutGrid },
  { key: "image", icon: TbPhoto },
] as const

export function DesktopFileView(props: {
  win: DesktopWindowState
  tab: DesktopTab
  onUpload: (folder: string) => void
  onDropUpload: (files: Promise<File[]>, folder: string) => void
}) {
  const t = useT()
  const { isHide, copy } = useUtil()
  const currentPath = () => standardizePath(props.tab.path || "/")

  const tabData = createWindowTabData(
    currentPath,
    () => props.win.id,
    () => props.tab.id,
  )

  const [viewLayout, setViewLayout] = createSignal<LayoutType>(
    (local["global_default_layout"] as LayoutType) || "list",
  )
  const [checkboxVisible, setCheckboxVisible] = createSignal(false)
  const [editingPath, setEditingPath] = createSignal(false)
  const [pathInput, setPathInput] = createSignal("")
  const [dropFolder, setDropFolder] = createSignal<string | undefined>()
  const [paneDropMode, setPaneDropMode] = createSignal<
    "internal" | "upload" | undefined
  >()
  const [marquee, setMarquee] = createSignal<{
    left: number
    top: number
    width: number
    height: number
  }>()

  let contentRef!: HTMLDivElement
  let pathInputEl: HTMLInputElement | undefined
  let gallery: LightGallery | undefined

  const isFolder = () =>
    [State.Folder, State.FetchingMore].includes(tabData.state.state)
  const isFile = () => tabData.state.state === State.File
  const writable = () =>
    isFolder() &&
    !!tabData.state.write &&
    (userCan("write_content") || !!tabData.state.write_content_bypass)
  const canWriteFs = () => isFolder() && !!tabData.state.write

  const visibleObjs = createMemo(() =>
    tabData.state.objs
      .map((obj, index) => ({ obj, index }))
      .filter(({ obj }) => !isHide(obj)),
  )

  const imageObjs = createMemo(() =>
    tabData.state.objs.filter((obj) => obj.type === ObjType.IMAGE),
  )

  const destroyGallery = () => {
    gallery?.destroy()
    gallery = undefined
  }

  createEffect(
    on([imageObjs, () => local["show_gallery_thumbnails"]], destroyGallery),
  )
  onCleanup(destroyGallery)

  const openGallery = (name: string) => {
    const imgs = imageObjs()
    if (!imgs.length) return
    if (!gallery) {
      gallery = lightGallery(document.createElement("div"), {
        addClass: "lightgallery-container",
        dynamic: true,
        thumbnail: local["show_gallery_thumbnails"] === "visible",
        plugins: [lgZoom, lgThumbnail, lgRotate, lgAutoplay, lgFullscreen],
        dynamicEl: imgs.map((obj) => {
          const raw = getLinkByDirAndObj(
            currentPath(),
            obj,
            "direct",
            false,
            true,
          )
          return {
            src: raw,
            thumb: obj.thumb === "" ? raw : obj.thumb,
            subHtml: `<h4>${obj.name}</h4>`,
          }
        }),
      })
    }
    const idx = imgs.findIndex((o) => o.name === name)
    gallery.openGallery(idx >= 0 ? idx : 0)
  }

  const navigate = (path: string, preview?: string, replace?: boolean) => {
    setEditingPath(false)
    navigateTab(props.win.id, props.tab.id, path, { preview, replace })
  }

  const openItem = (obj: StoreObj) => {
    const next = pathJoin(currentPath(), obj.name)
    navigate(next)
  }

  const countText = (items: StoreObj[], prefix: "count" | "selected") => {
    if (!items.length) return ""
    const folders = items.filter((o) => o.is_dir).length
    const files = items.length - folders
    const vars = { folders: String(folders), files: String(files) }
    const key =
      folders && files
        ? prefix
        : folders
          ? `${prefix}_folders`
          : `${prefix}_files`
    return t(`home.obj.count.${key}`, vars)
  }

  const statusText = createMemo(() => {
    const sel = tabData.selectedObjs()
    if (sel.length > 0) return countText(sel, "selected")
    return countText(tabData.state.objs, "count")
  })

  const canPasteHere = () => {
    const entry = desktopClipboard()
    return (
      !!entry &&
      canWriteFs() &&
      userCan(entry.mode) &&
      !transferBusy() &&
      !invalidTransferTarget(entry, currentPath())
    )
  }

  const stageItems = (
    mode: "copy" | "move",
    items = tabData.selectedObjs(),
  ) => {
    if (!items.length) return
    stageDesktopClipboard(
      mode,
      currentPath(),
      items.map((o) => ({ name: o.name, directory: o.is_dir })),
    )
  }

  const requestPaste = () => {
    if (!canPasteHere()) return
    setDesktopModal({ type: "paste", target: currentPath() })
  }

  const requestDelete = (items = tabData.selectedObjs()) => {
    if (!items.length || !canWriteFs() || !userCan("delete")) return
    setDesktopModal({
      type: "delete",
      windowId: props.win.id,
      dir: currentPath(),
      items,
    })
  }

  const requestRename = (item?: StoreObj) => {
    const target =
      item ??
      (tabData.selectedObjs().length === 1
        ? tabData.selectedObjs()[0]
        : undefined)
    if (!target || !canWriteFs() || !userCan("rename")) return
    setDesktopModal({
      type: "rename",
      windowId: props.win.id,
      dir: currentPath(),
      item: target,
    })
  }

  const copyLinks = (items: StoreObj[]) => {
    const text = items
      .map((obj) =>
        getLinkByDirAndObj(
          currentPath(),
          obj,
          obj.is_dir ? "preview" : "direct",
          false,
          true,
        ),
      )
      .join("\n")
    if (text) copy(text)
  }

  const downloadItems = (items: StoreObj[]) => {
    for (const obj of items) {
      if (obj.is_dir) continue
      const url = getLinkByDirAndObj(currentPath(), obj, "direct", false, true)
      window.open(url, "_blank")
    }
  }

  const openContextMenu = (
    event: MouseEvent,
    targetItem?: StoreObj,
    index?: number,
  ) => {
    event.preventDefault()
    event.stopPropagation()
    let items: StoreObj[] = []
    if (targetItem && index !== undefined) {
      if (!targetItem.selected) {
        tabData.selectIndex(index, true, true)
      }
      items = tabData.selectedObjs()
      if (!items.length) items = [targetItem]
    }
    setDesktopMenu({
      x: event.clientX,
      y: event.clientY,
      windowId: props.win.id,
      tabId: props.tab.id,
      dir: currentPath(),
      writable: canWriteFs(),
      items,
      targetItem,
      onRefresh: () => void tabData.refresh(true),
      onSelectAll: () => tabData.selectAll(true),
      onUpload: () => props.onUpload(currentPath()),
    })
  }

  // Register keyboard shortcut handler for this window
  createEffect(() => {
    const id = props.win.id
    windowHandlers.set(id, {
      copy: () => {
        if (isFolder()) stageItems("copy")
        else if (isFile())
          stageDesktopClipboard("copy", pathDir(currentPath()) || "/", [
            { name: tabData.state.obj.name, directory: false },
          ])
      },
      cut: () => {
        if (isFolder() && canWriteFs()) stageItems("move")
      },
      paste: () => requestPaste(),
      selectAll: () => {
        if (isFolder()) tabData.selectAll(true)
      },
      openSelected: () => {
        const sel = tabData.selectedObjs()
        if (sel.length === 1) openItem(sel[0])
      },
      renameSelected: () => {
        if (isFolder()) requestRename()
      },
      deleteSelected: () => {
        if (isFolder()) requestDelete()
      },
      clearSelection: () => {
        if (isFolder()) tabData.selectAll(false)
      },
      search: () => {
        setDesktopModal({
          type: "search",
          windowId: props.win.id,
          tabId: props.tab.id,
          dir: isFile() ? pathDir(currentPath()) || "/" : currentPath(),
        })
      },
    })
    onCleanup(() => windowHandlers.delete(id))
  })

  // Breadcrumb parts
  const pathParts = createMemo(() => currentPath().split("/").filter(Boolean))
  const crumbLabels = createMemo(() => [
    t("manage.sidemenu.home"),
    ...pathParts(),
  ])
  const crumbTarget = (idx: number) =>
    idx === 0 ? "/" : "/" + pathParts().slice(0, idx).join("/")

  const startPathEdit = () => {
    setPathInput(currentPath())
    setEditingPath(true)
    queueMicrotask(() => {
      pathInputEl?.focus()
      pathInputEl?.select()
    })
  }

  const submitPathEdit = (e: SubmitEvent) => {
    e.preventDefault()
    const parts: string[] = []
    for (const part of pathInput().split("/")) {
      if (part === "..") parts.pop()
      else if (part && part !== ".") parts.push(part)
    }
    const target = parts.length ? "/" + parts.join("/") : "/"
    setEditingPath(false)
    navigate(target)
  }

  // Drag & Drop helpers
  const canDropTo = (target: string) => {
    const drag = desktopDrag()
    if (!drag) return false
    return !invalidTransferTarget(
      { mode: "move", source: drag.source, items: drag.items },
      target,
    )
  }

  const executeDrop = (event: DragEvent, target: string) => {
    const drag = desktopDrag()
    setDesktopDrag(undefined)
    setDropFolder(undefined)
    setPaneDropMode(undefined)
    if (!drag || !canDropTo(target)) return
    const dest = standardizePath(target)
    if (event.altKey) {
      if (userCan("copy")) {
        void executeDesktopTransfer(
          { mode: "copy", source: drag.source, items: drag.items },
          dest,
        )
      }
    } else if (event.shiftKey) {
      if (userCan("move")) {
        void executeDesktopTransfer(
          { mode: "move", source: drag.source, items: drag.items },
          dest,
        )
      }
    } else {
      setPendingDrop({
        source: drag.source,
        target: dest,
        items: drag.items,
      })
    }
  }

  const onItemDragStart = (event: DragEvent, obj: StoreObj, index: number) => {
    if (!isFolder() || !event.dataTransfer) return
    if (!obj.selected) {
      tabData.selectIndex(index, true, true)
    }
    const items = tabData
      .selectedObjs()
      .map((o) => ({ name: o.name, directory: o.is_dir }))
    if (!items.length) return
    setDesktopDrag({
      sourceWindowId: props.win.id,
      source: currentPath(),
      items,
    })
    event.dataTransfer.clearData()
    event.dataTransfer.effectAllowed = "copyMove"
    event.dataTransfer.setData(DESKTOP_DRAG_MIME, "1")
    const badge = document.createElement("div")
    badge.className = "file-move-badge"
    badge.textContent = t("home.desktop.drag_items", { count: items.length })
    document.body.append(badge)
    event.dataTransfer.setDragImage(badge, 12, 12)
    requestAnimationFrame(() => badge.remove())
  }

  const onItemDragEnd = () => {
    setDesktopDrag(undefined)
    setDropFolder(undefined)
    setPaneDropMode(undefined)
  }

  const onItemClick = (event: MouseEvent, obj: StoreObj, index: number) => {
    event.preventDefault()
    event.stopPropagation()
    if (isMobile) {
      openItem(obj)
      return
    }
    if (event.ctrlKey || event.metaKey) {
      tabData.selectIndex(index, !obj.selected)
    } else if (event.shiftKey) {
      tabData.selectIndex(index, true)
    } else {
      tabData.selectIndex(index, true, true)
    }
  }

  const onItemDblClick = (event: MouseEvent, obj: StoreObj) => {
    event.preventDefault()
    event.stopPropagation()
    openItem(obj)
  }

  const onItemAuxClick = (event: MouseEvent, obj: StoreObj) => {
    if (event.button === 1 && obj.is_dir) {
      event.preventDefault()
      event.stopPropagation()
      addTab(props.win.id, pathJoin(currentPath(), obj.name), true)
    }
  }

  // Marquee pointer selection inside empty content area
  const startMarquee = (event: PointerEvent) => {
    if (!isFolder() || event.button !== 0) return
    const target = event.target as HTMLElement
    if (
      target.closest(
        ".desktop-item, button, input, label, a, .desktop-list-header",
      )
    ) {
      return
    }
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
      tabData.selectAll(false)
    }
    const container = contentRef
    if (!container) return
    const rect = container.getBoundingClientRect()
    const startX = event.clientX - rect.left + container.scrollLeft
    const startY = event.clientY - rect.top + container.scrollTop
    let active = false

    const onMove = (e: PointerEvent) => {
      const curX = e.clientX - rect.left + container.scrollLeft
      const curY = e.clientY - rect.top + container.scrollTop
      const dx = Math.abs(curX - startX)
      const dy = Math.abs(curY - startY)
      if (!active && dx < 4 && dy < 4) return
      active = true
      const left = Math.min(startX, curX)
      const top = Math.min(startY, curY)
      const width = Math.abs(curX - startX)
      const height = Math.abs(curY - startY)
      setMarquee({ left, top, width, height })

      const box = {
        left: rect.left + left - container.scrollLeft,
        top: rect.top + top - container.scrollTop,
        right: rect.left + left - container.scrollLeft + width,
        bottom: rect.top + top - container.scrollTop + height,
      }
      const nodes = container.querySelectorAll<HTMLElement>(
        ".desktop-item[data-index]",
      )
      nodes.forEach((node) => {
        const idx = Number(node.dataset.index)
        if (Number.isNaN(idx)) return
        const nr = node.getBoundingClientRect()
        const intersects =
          nr.left < box.right &&
          nr.right > box.left &&
          nr.top < box.bottom &&
          nr.bottom > box.top
        if (intersects && !tabData.state.objs[idx]?.selected) {
          tabData.selectIndex(idx, true)
        } else if (
          !intersects &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey &&
          tabData.state.objs[idx]?.selected
        ) {
          tabData.selectIndex(idx, false)
        }
      })
    }

    const onUp = () => {
      setMarquee(undefined)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }

    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  // Pane-level drag & drop (both internal copy/move and external OS file upload)
  const onPaneDragOver = (event: DragEvent) => {
    const dt = event.dataTransfer
    if (!dt) return
    if (dt.types.includes(DESKTOP_DRAG_MIME)) {
      if (isFolder() && canDropTo(currentPath())) {
        event.preventDefault()
        dt.dropEffect = event.altKey ? "copy" : "move"
        setPaneDropMode("internal")
      }
      return
    }
    if (dt.types.includes("Files") && writable()) {
      event.preventDefault()
      dt.dropEffect = "copy"
      setPaneDropMode("upload")
    }
  }

  const onPaneDragLeave = (event: DragEvent) => {
    if (
      !(event.currentTarget as HTMLElement | null)?.contains(
        event.relatedTarget as Node | null,
      )
    ) {
      setPaneDropMode(undefined)
      setDropFolder(undefined)
    }
  }

  const onPaneDrop = (event: DragEvent) => {
    const dt = event.dataTransfer
    if (!dt) return
    if (dt.types.includes(DESKTOP_DRAG_MIME)) {
      if (isFolder() && canDropTo(currentPath())) {
        event.preventDefault()
        event.stopPropagation()
        executeDrop(event, currentPath())
      } else {
        setPaneDropMode(undefined)
      }
      return
    }
    if (dt.types.includes("Files") && writable()) {
      event.preventDefault()
      event.stopPropagation()
      setPaneDropMode(undefined)
      props.onDropUpload(droppedFiles(dt), currentPath())
    }
  }

  const sortCol = (col: "name" | "size" | "modified") => {
    const s = tabData.sort()
    return (
      <button
        type="button"
        class="drive-sort"
        onClick={() => tabData.setSort(nextListSort(s, col, true))}
      >
        {t(`home.obj.${col}`)}
        <Show when={s.orderBy === col}>
          {s.reverse ? <TbArrowDown /> : <TbArrowUp />}
        </Show>
      </button>
    )
  }

  const nameParts = (obj: StoreObj) => {
    const name = obj.name
    const dot = name.lastIndexOf(".")
    if (obj.is_dir || dot <= 0 || dot === name.length - 1) {
      return { base: name, ext: "" }
    }
    return { base: name.slice(0, dot), ext: name.slice(dot) }
  }

  const renderGridItem = (obj: StoreObj, index: number) => {
    const parts = nameParts(obj)
    const itemPath = () => pathJoin(currentPath(), obj.name)
    const isDropTarget = () => obj.is_dir && dropFolder() === itemPath()
    const iconSize = Math.max(
      36,
      parseInt(local["grid_item_size"] || "96") - 22,
    )
    return (
      <div
        class="desktop-item desktop-grid-item"
        classList={{
          selected: !!obj.selected,
          "file-move-target": isDropTarget(),
        }}
        data-index={index}
        draggable={true}
        onDragStart={(e) => onItemDragStart(e, obj, index)}
        onDragEnd={onItemDragEnd}
        onDragOver={(e) => {
          if (!obj.is_dir || !e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME))
            return
          if (!canDropTo(itemPath())) return
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = e.altKey ? "copy" : "move"
          setDropFolder(itemPath())
          setPaneDropMode(undefined)
        }}
        onDragLeave={(e) => {
          if (
            isDropTarget() &&
            !e.currentTarget.contains(e.relatedTarget as Node | null)
          ) {
            setDropFolder(undefined)
          }
        }}
        onDrop={(e) => {
          if (!obj.is_dir || !e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME))
            return
          e.preventDefault()
          e.stopPropagation()
          executeDrop(e, itemPath())
        }}
        onClick={(e) => onItemClick(e, obj, index)}
        onDblClick={(e) => onItemDblClick(e, obj)}
        onMouseDown={(e) => {
          if (e.button === 1 && obj.is_dir) e.preventDefault()
        }}
        onAuxClick={(e) => onItemAuxClick(e, obj)}
        onContextMenu={(e) => openContextMenu(e, obj, index)}
      >
        <div class="desktop-grid-thumb">
          <Show when={checkboxVisible()}>
            <div
              class="desktop-grid-check"
              onClick={(e) => e.stopPropagation()}
            >
              <ItemCheckbox
                checked={obj.selected}
                onChange={(e: any) =>
                  tabData.selectIndex(index, e.target.checked)
                }
              />
            </div>
          </Show>
          <div
            onClick={(e) => {
              if (obj.type === ObjType.IMAGE && !e.ctrlKey && !e.metaKey) {
                e.stopPropagation()
                openGallery(obj.name)
              }
            }}
          >
            <Show
              when={obj.thumb}
              fallback={<FileGlyph obj={obj} size={iconSize} />}
            >
              <ImageWithError
                maxH="$full"
                maxW="$full"
                rounded="$md"
                fallback={<CenterLoading size="sm" />}
                fallbackErr={<FileGlyph obj={obj} size={iconSize} />}
                src={obj.thumb}
                loading="lazy"
              />
            </Show>
          </div>
        </div>
        <div class="grid-filename" title={obj.name}>
          <span class="grid-filename-base">{parts.base}</span>
          <Show when={parts.ext}>
            <span class="grid-filename-ext">{parts.ext}</span>
          </Show>
        </div>
      </div>
    )
  }

  return (
    <div class="desktop-file-view">
      {/* Top address / navigation bar */}
      <div class="desktop-nav-bar">
        <div class="desktop-nav-arrows">
          <button
            type="button"
            class="desktop-icon-btn"
            disabled={props.tab.historyIndex <= 0}
            title={t("home.desktop.back")}
            aria-label={t("home.desktop.back")}
            onClick={() => goBack(props.win.id, props.tab.id)}
          >
            <TbChevronLeft />
          </button>
          <button
            type="button"
            class="desktop-icon-btn"
            disabled={props.tab.historyIndex >= props.tab.history.length - 1}
            title={t("home.desktop.forward")}
            aria-label={t("home.desktop.forward")}
            onClick={() => goForward(props.win.id, props.tab.id)}
          >
            <TbChevronRight />
          </button>
          <button
            type="button"
            class="desktop-icon-btn"
            disabled={currentPath() === "/"}
            title={t("home.desktop.up")}
            aria-label={t("home.desktop.up")}
            onClick={() => navigate(pathDir(currentPath()) || "/")}
          >
            <TbArrowUp />
          </button>
          <button
            type="button"
            class="desktop-icon-btn"
            title={t("home.toolbar.refresh")}
            aria-label={t("home.toolbar.refresh")}
            onClick={() => void tabData.refresh(true)}
          >
            <TbRefresh />
          </button>
        </div>

        <Show
          when={editingPath()}
          fallback={
            <div
              class="desktop-address-bar"
              onDblClick={(e) => {
                if ((e.target as Element).closest("button")) return
                startPathEdit()
              }}
            >
              <CompactPath
                parts={crumbLabels()}
                select={(index) => navigate(crumbTarget(index))}
                render={(index) => {
                  const target = crumbTarget(index)
                  const isCurrent = () => index === crumbLabels().length - 1
                  return (
                    <button
                      type="button"
                      class="nav-link desktop-crumb"
                      classList={{
                        "file-move-target": dropFolder() === target,
                      }}
                      aria-current={isCurrent() ? "page" : undefined}
                      onClick={() => {
                        if (!isCurrent()) navigate(target)
                      }}
                      onDragOver={(e) => {
                        if (!e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME))
                          return
                        if (!canDropTo(target)) return
                        e.preventDefault()
                        e.stopPropagation()
                        e.dataTransfer.dropEffect = e.altKey ? "copy" : "move"
                        setDropFolder(target)
                      }}
                      onDragLeave={(e) => {
                        if (
                          dropFolder() === target &&
                          !e.currentTarget.contains(
                            e.relatedTarget as Node | null,
                          )
                        ) {
                          setDropFolder(undefined)
                        }
                      }}
                      onDrop={(e) => {
                        if (!e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME))
                          return
                        e.preventDefault()
                        e.stopPropagation()
                        executeDrop(e, target)
                      }}
                    >
                      {crumbLabels()[index]}
                    </button>
                  )
                }}
              />
            </div>
          }
        >
          <form
            class="desktop-address-bar path-editor"
            onSubmit={submitPathEdit}
            onFocusOut={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setEditingPath(false)
              }
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === "Escape") {
                e.preventDefault()
                setEditingPath(false)
              }
            }}
          >
            <input
              ref={pathInputEl}
              value={pathInput()}
              onInput={(e) => setPathInput(e.currentTarget.value)}
              spellcheck={false}
              autocomplete="off"
              aria-label={t("metas.path")}
            />
          </form>
        </Show>

        <button
          type="button"
          class="desktop-search-btn"
          title={t("home.search.search")}
          aria-label={t("home.search.search")}
          onClick={() =>
            setDesktopModal({
              type: "search",
              windowId: props.win.id,
              tabId: props.tab.id,
              dir: isFile() ? pathDir(currentPath()) || "/" : currentPath(),
            })
          }
        >
          <TbSearch />
          <span>{t("home.search.search")}</span>
        </button>
      </div>

      {/* Action toolbar */}
      <div class="desktop-action-bar">
        <Show
          when={!isFile()}
          fallback={
            <>
              <button
                type="button"
                class="desktop-tool-btn"
                onClick={() => navigate(pathDir(currentPath()) || "/")}
              >
                <TbArrowLeft />
                <span>{t("home.workspace.back_folder")}</span>
              </button>
              <div class="desktop-file-badge">
                <FileGlyph obj={tabData.state.obj} size={20} />
                <strong title={tabData.state.obj.name}>
                  {tabData.state.obj.name}
                </strong>
                <small>{getFileSize(tabData.state.obj.size)}</small>
              </div>
              <div class="desktop-action-spacer" />
              <button
                type="button"
                class="desktop-icon-btn"
                title={t("home.preview.open_in_new_window")}
                onClick={() =>
                  window.open(
                    joinBase(encodePath(currentPath(), true)),
                    "_blank",
                  )
                }
              >
                <TbExternalLink />
              </button>
              <Show when={tabData.state.raw_url}>
                <a
                  class="desktop-tool-btn primary"
                  href={tabData.state.raw_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <TbDownload />
                  <span>{t("home.preview.download")}</span>
                </a>
              </Show>
            </>
          }
        >
          <Show when={writable()}>
            <button
              type="button"
              class="desktop-tool-btn primary"
              onClick={() => props.onUpload(currentPath())}
            >
              <TbUpload />
              <span>{t("home.toolbar.upload")}</span>
            </button>
            <button
              type="button"
              class="desktop-tool-btn"
              onClick={() =>
                setDesktopModal({
                  type: "new_file",
                  windowId: props.win.id,
                  dir: currentPath(),
                })
              }
            >
              <TbFilePlus />
              <span>{t("home.toolbar.new_file")}</span>
            </button>
            <button
              type="button"
              class="desktop-tool-btn"
              onClick={() =>
                setDesktopModal({
                  type: "mkdir",
                  windowId: props.win.id,
                  dir: currentPath(),
                })
              }
            >
              <TbFolderPlus />
              <span>{t("home.toolbar.mkdir")}</span>
            </button>
          </Show>
          <div class="desktop-action-spacer" />
          <button
            type="button"
            class="desktop-icon-btn"
            classList={{ active: checkboxVisible() }}
            title={t("home.toolbar.toggle_checkbox")}
            aria-pressed={checkboxVisible()}
            onClick={() => setCheckboxVisible((v) => !v)}
          >
            <TbCheckbox />
          </button>
          <ViewSelector
            label={t("home.local_settings.global_default_layout")}
            value={viewLayout()}
            options={viewOptions.map(({ key, icon }) => ({
              value: key,
              label: t(`home.layouts.${key}`),
              icon,
            }))}
            onChange={setViewLayout}
          />
          <Menu placement="bottom-end" offset={6}>
            <MenuTrigger
              as="button"
              type="button"
              class="desktop-icon-btn"
              aria-label={t("home.toolbar.more")}
              title={t("home.toolbar.more")}
            >
              <TbDots />
            </MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={() => tabData.selectAll(true)}>
                {t("home.desktop.select_all")}
              </MenuItem>
              <Show when={canPasteHere()}>
                <MenuItem onSelect={requestPaste}>
                  {t("home.workspace.paste")}
                </MenuItem>
              </Show>
              <MenuItem onSelect={() => bus.emit("tool", "local_settings")}>
                {t("home.toolbar.local_settings")}
              </MenuItem>
            </MenuContent>
          </Menu>
        </Show>
      </div>

      {/* Shared clipboard banner */}
      <Show when={isFolder() ? desktopClipboard() : undefined}>
        {(entry) => (
          <div class="desktop-clipboard-bar">
            <div class="desktop-clipboard-info">
              {entry().mode === "move" ? <TbScissors /> : <TbClipboard />}
              <span>
                {t(
                  entry().mode === "move"
                    ? "home.workspace.cut_items"
                    : "home.workspace.copied_items",
                  { count: entry().items.length },
                )}
              </span>
              <small title={entry().source}>{entry().source}</small>
            </div>
            <div class="desktop-clipboard-actions">
              <button
                type="button"
                class="desktop-tool-btn primary"
                disabled={!canPasteHere()}
                onClick={requestPaste}
              >
                <TbClipboardCheck />
                <span>{t("home.workspace.paste")}</span>
              </button>
              <button
                type="button"
                class="desktop-icon-btn"
                title={t("home.workspace.clear_clipboard")}
                aria-label={t("home.workspace.clear_clipboard")}
                disabled={transferBusy()}
                onClick={() => setDesktopClipboard(undefined)}
              >
                <TbX />
              </button>
            </div>
          </div>
        )}
      </Show>

      {/* Main scrollable content pane */}
      <div
        ref={contentRef}
        class="desktop-content-area"
        classList={{
          "drop-internal": paneDropMode() === "internal",
          "drop-upload": paneDropMode() === "upload",
        }}
        onPointerDown={startMarquee}
        onContextMenu={(e) => {
          if (!isFolder()) return
          if ((e.target as Element).closest(".desktop-item")) return
          openContextMenu(e)
        }}
        onDragOver={onPaneDragOver}
        onDragLeave={onPaneDragLeave}
        onDrop={onPaneDrop}
      >
        <Switch>
          <Match when={tabData.state.err}>
            <Error msg={tabData.state.err} disableColor />
          </Match>
          <Match
            when={[
              State.Initial,
              State.FetchingObj,
              State.FetchingObjs,
            ].includes(tabData.state.state)}
          >
            <FullLoading />
          </Match>
          <Match when={tabData.state.state === State.NeedPassword}>
            <Password
              title={t("home.input_password")}
              password={password}
              setPassword={setPassword}
              enterCallback={() => void tabData.refresh(true, true)}
            />
          </Match>
          <Match when={isFile()}>
            <DesktopFilePreview
              state={tabData.state as any}
              path={currentPath()}
              previewKey={props.tab.preview}
              onPreviewKeyChange={(key) =>
                setTabMeta(props.win.id, props.tab.id, { preview: key })
              }
              onNavigate={(p, preview) => navigate(p, preview)}
              onReplace={(p) => navigate(p, undefined, true)}
              onBack={() => navigate(pathDir(currentPath()) || "/")}
            />
          </Match>
          <Match when={isFolder()}>
            <Show
              when={visibleObjs().length > 0}
              fallback={
                <div class="desktop-empty-state">
                  <TbFolder size={40} />
                  <p>{t("home.workspace.empty")}</p>
                  <Show when={writable()}>
                    <div class="desktop-empty-actions">
                      <button
                        type="button"
                        class="desktop-empty-card"
                        onClick={() =>
                          setDesktopModal({
                            type: "mkdir",
                            windowId: props.win.id,
                            dir: currentPath(),
                          })
                        }
                      >
                        <TbFolderPlus />
                        <span>{t("home.toolbar.mkdir")}</span>
                      </button>
                      <button
                        type="button"
                        class="desktop-empty-card upload"
                        onClick={() => props.onUpload(currentPath())}
                      >
                        <TbUpload />
                        <span>{t("home.toolbar.upload")}</span>
                      </button>
                    </div>
                  </Show>
                </div>
              }
            >
              <Switch>
                <Match when={viewLayout() === "list"}>
                  <div class="desktop-list">
                    <div class="desktop-list-header">
                      <div class="desktop-col-name">
                        <Show when={checkboxVisible()}>
                          <ItemCheckbox
                            checked={tabData.allChecked()}
                            indeterminate={tabData.isIndeterminate()}
                            onChange={(e: any) =>
                              tabData.selectAll(e.target.checked)
                            }
                          />
                        </Show>
                        {sortCol("name")}
                      </div>
                      <div class="desktop-col-size">{sortCol("size")}</div>
                      <div class="desktop-col-mod">{sortCol("modified")}</div>
                    </div>
                    <For each={visibleObjs()}>
                      {({ obj, index }) => {
                        const itemPath = () => pathJoin(currentPath(), obj.name)
                        const isDropTarget = () =>
                          obj.is_dir && dropFolder() === itemPath()
                        return (
                          <div
                            class="desktop-item desktop-list-row"
                            classList={{
                              selected: !!obj.selected,
                              "file-move-target": isDropTarget(),
                            }}
                            data-index={index}
                            draggable={true}
                            onDragStart={(e) => onItemDragStart(e, obj, index)}
                            onDragEnd={onItemDragEnd}
                            onDragOver={(e) => {
                              if (
                                !obj.is_dir ||
                                !e.dataTransfer?.types.includes(
                                  DESKTOP_DRAG_MIME,
                                )
                              )
                                return
                              if (!canDropTo(itemPath())) return
                              e.preventDefault()
                              e.stopPropagation()
                              e.dataTransfer.dropEffect = e.altKey
                                ? "copy"
                                : "move"
                              setDropFolder(itemPath())
                              setPaneDropMode(undefined)
                            }}
                            onDragLeave={(e) => {
                              if (
                                isDropTarget() &&
                                !e.currentTarget.contains(
                                  e.relatedTarget as Node | null,
                                )
                              ) {
                                setDropFolder(undefined)
                              }
                            }}
                            onDrop={(e) => {
                              if (
                                !obj.is_dir ||
                                !e.dataTransfer?.types.includes(
                                  DESKTOP_DRAG_MIME,
                                )
                              )
                                return
                              e.preventDefault()
                              e.stopPropagation()
                              executeDrop(e, itemPath())
                            }}
                            onClick={(e) => onItemClick(e, obj, index)}
                            onDblClick={(e) => onItemDblClick(e, obj)}
                            onMouseDown={(e) => {
                              if (e.button === 1 && obj.is_dir)
                                e.preventDefault()
                            }}
                            onAuxClick={(e) => onItemAuxClick(e, obj)}
                            onContextMenu={(e) =>
                              openContextMenu(e, obj, index)
                            }
                          >
                            <div class="desktop-col-name">
                              <Show when={checkboxVisible()}>
                                <span onClick={(e) => e.stopPropagation()}>
                                  <ItemCheckbox
                                    checked={obj.selected}
                                    onChange={(e: any) =>
                                      tabData.selectIndex(
                                        index,
                                        e.target.checked,
                                      )
                                    }
                                  />
                                </span>
                              </Show>
                              <span
                                class="drive-file-icon"
                                onClick={(e) => {
                                  if (
                                    obj.type === ObjType.IMAGE &&
                                    !e.ctrlKey &&
                                    !e.metaKey
                                  ) {
                                    e.stopPropagation()
                                    openGallery(obj.name)
                                  }
                                }}
                              >
                                <FileGlyph obj={obj} size={22} />
                              </span>
                              <span class="desktop-row-name" title={obj.name}>
                                {obj.name}
                              </span>
                            </div>
                            <div class="desktop-col-size">
                              <Show
                                when={showDiskUsage(obj.mount_details)}
                                fallback={getFileSize(obj.size)}
                              >
                                <Show
                                  when={
                                    !getSettingBool(
                                      "show_disk_usage_in_plain_text",
                                    )
                                  }
                                  fallback={toReadableUsage(obj.mount_details!)}
                                >
                                  <Progress
                                    w="$full"
                                    trackColor="$info3"
                                    rounded="$full"
                                    size="sm"
                                    value={usedPercentage(obj.mount_details!)}
                                  >
                                    <ProgressIndicator
                                      color={
                                        nearlyFull(obj.mount_details!)
                                          ? "$danger6"
                                          : "$info6"
                                      }
                                      rounded="$md"
                                    />
                                    <ProgressLabel fontSize="10px">
                                      {toReadableUsage(obj.mount_details!)}
                                    </ProgressLabel>
                                  </Progress>
                                </Show>
                              </Show>
                            </div>
                            <div class="desktop-col-mod">
                              {formatDate(obj.modified)}
                            </div>
                            <button
                              type="button"
                              class="drive-row-menu"
                              aria-label={t("home.toolbar.more")}
                              onClick={(e) => openContextMenu(e, obj, index)}
                            >
                              <TbDots />
                            </button>
                          </div>
                        )
                      }}
                    </For>
                  </div>
                </Match>
                <Match when={viewLayout() === "grid"}>
                  <Grid
                    w="$full"
                    gap="$2"
                    templateColumns={`repeat(auto-fill, minmax(${
                      parseInt(local["grid_item_size"] || "96") + 20
                    }px, 1fr))`}
                  >
                    <For each={visibleObjs()}>
                      {({ obj, index }) => renderGridItem(obj, index)}
                    </For>
                  </Grid>
                </Match>
                <Match when={viewLayout() === "image"}>
                  <VStack w="$full" spacing="$3" alignItems="stretch">
                    <Show when={visibleObjs().some(({ obj }) => obj.is_dir)}>
                      <Grid
                        w="$full"
                        gap="$2"
                        templateColumns="repeat(auto-fill, minmax(110px, 1fr))"
                      >
                        <For
                          each={visibleObjs().filter(({ obj }) => obj.is_dir)}
                        >
                          {({ obj, index }) => renderGridItem(obj, index)}
                        </For>
                      </Grid>
                    </Show>
                    <Show
                      when={imageObjs().length > 0}
                      fallback={
                        <Text color="$neutral11" p="$4" textAlign="center">
                          {t("home.no_images")}
                        </Text>
                      }
                    >
                      <div class="desktop-image-grid">
                        <For
                          each={visibleObjs().filter(
                            ({ obj }) => obj.type === ObjType.IMAGE,
                          )}
                        >
                          {({ obj, index }) => (
                            <div
                              class="desktop-item desktop-image-card"
                              classList={{ selected: !!obj.selected }}
                              data-index={index}
                              draggable={true}
                              onDragStart={(e) =>
                                onItemDragStart(e, obj, index)
                              }
                              onDragEnd={onItemDragEnd}
                              onClick={(e) => onItemClick(e, obj, index)}
                              onDblClick={() => openGallery(obj.name)}
                              onContextMenu={(e) =>
                                openContextMenu(e, obj, index)
                              }
                            >
                              <ImageWithError
                                src={
                                  obj.thumb ||
                                  getLinkByDirAndObj(
                                    currentPath(),
                                    obj,
                                    "direct",
                                    false,
                                    true,
                                  )
                                }
                                fallback={<CenterLoading size="sm" />}
                                fallbackErr={<FileGlyph obj={obj} size={42} />}
                                loading="lazy"
                              />
                              <span title={obj.name}>{obj.name}</span>
                            </div>
                          )}
                        </For>
                      </div>
                    </Show>
                  </VStack>
                </Match>
              </Switch>

              {/* Pagination */}
              <div class="desktop-pager">
                <Switch>
                  <Match when={tabData.state.state === State.FetchingMore}>
                    <FullLoading py="$2" size="sm" thickness={3} />
                  </Match>
                  <Match when={getPagination().type === "pagination"}>
                    <Paginator
                      total={tabData.state.total}
                      defaultCurrent={tabData.page()}
                      defaultPageSize={getPagination().size}
                      onChange={(p) => void tabData.changePage(p)}
                    />
                  </Match>
                  <Match
                    when={
                      getPagination().type === "load_more" ||
                      getPagination().type === "auto_load_more"
                    }
                  >
                    <Show when={!tabData.allLoaded()}>
                      <Button size="sm" onClick={() => void tabData.loadMore()}>
                        {t("home.load_more")}
                      </Button>
                    </Show>
                  </Match>
                </Switch>
              </div>
            </Show>
          </Match>
        </Switch>

        <Show when={marquee()}>
          {(m) => (
            <div
              class="desktop-marquee"
              style={{
                left: `${m().left}px`,
                top: `${m().top}px`,
                width: `${m().width}px`,
                height: `${m().height}px`,
              }}
            />
          )}
        </Show>

        <Show when={paneDropMode()}>
          {(mode) => (
            <div class="desktop-drop-pill">
              {mode() === "upload"
                ? t("home.desktop.drop_upload_hint", { target: currentPath() })
                : t("home.desktop.drop_transfer_hint", {
                    target: currentPath(),
                  })}
            </div>
          )}
        </Show>
      </div>

      {/* Bottom status & selection actions bar */}
      <Show when={isFolder()}>
        <div class="desktop-status-bar">
          <span class="desktop-status-text">{statusText()}</span>
          <Show when={tabData.haveSelected()}>
            <div class="desktop-status-actions">
              <Show when={canWriteFs() && userCan("move")}>
                <button
                  type="button"
                  title={t("home.workspace.cut")}
                  onClick={() => stageItems("move")}
                >
                  <TbScissors />
                  <span>{t("home.workspace.cut")}</span>
                </button>
              </Show>
              <Show when={userCan("copy")}>
                <button
                  type="button"
                  title={t("home.toolbar.copy")}
                  onClick={() => stageItems("copy")}
                >
                  <TbCopy />
                  <span>{t("home.toolbar.copy")}</span>
                </button>
              </Show>
              <Show
                when={
                  tabData.selectedObjs().length === 1 &&
                  canWriteFs() &&
                  userCan("rename")
                }
              >
                <button
                  type="button"
                  title={t("home.toolbar.rename")}
                  onClick={() => requestRename()}
                >
                  <span>{t("home.toolbar.rename")}</span>
                </button>
              </Show>
              <Show when={canWriteFs() && userCan("delete")}>
                <button
                  type="button"
                  class="danger"
                  title={t("home.toolbar.delete")}
                  onClick={() => requestDelete()}
                >
                  <TbTrash />
                  <span>{t("home.toolbar.delete")}</span>
                </button>
              </Show>
              <Show when={tabData.selectedObjs().some((o) => !o.is_dir)}>
                <button
                  type="button"
                  title={t("home.toolbar.download")}
                  onClick={() => downloadItems(tabData.selectedObjs())}
                >
                  <TbDownload />
                </button>
              </Show>
              <button
                type="button"
                title={t("home.toolbar.copy_link")}
                onClick={() => copyLinks(tabData.selectedObjs())}
              >
                {t("home.toolbar.copy_link")}
              </button>
              <button
                type="button"
                title={t("home.toolbar.cancel_select")}
                onClick={() => tabData.selectAll(false)}
              >
                <TbX />
              </button>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  )
}
