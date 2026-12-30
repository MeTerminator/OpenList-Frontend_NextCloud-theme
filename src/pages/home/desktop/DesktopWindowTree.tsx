import { For, Show, createEffect, createSignal, on, onCleanup } from "solid-js"
import {
  TbChevronRight,
  TbCurrentLocation,
  TbFolder,
  TbRefresh,
} from "solid-icons/tb"
import { useT, useUtil } from "~/hooks"
import { userCan } from "~/store"
import type { Obj } from "~/types"
import { pathJoin, standardizePath } from "~/utils"
import { createFileTree } from "../fileTree"
import { FileGlyph } from "../folder/FileGlyph"
import {
  DESKTOP_DRAG_MIME,
  desktopDrag,
  executeDesktopTransfer,
  invalidTransferTarget,
  setDesktopDrag,
  setPendingDrop,
} from "./store"

function DesktopTreeNode(props: {
  path: string
  tree: ReturnType<typeof createFileTree>
  obj?: Obj
  label: string
  onOpenPath: (path: string, target: "current" | "new") => void
}) {
  const t = useT()
  const { isHidePath } = useUtil()
  const directory = () => !props.obj || props.obj.is_dir
  const dir = directory() ? props.tree.get(props.path) : undefined
  const expanded = () => dir?.expanded() ?? false
  const toggle = (open?: boolean) => props.tree.toggle(props.path, open)
  const [dropOver, setDropOver] = createSignal(false)
  let expandTimer: number | undefined
  onCleanup(() => clearTimeout(expandTimer))

  const clearDrop = () => {
    clearTimeout(expandTimer)
    setDropOver(false)
  }

  const canAcceptDrag = () => {
    const drag = desktopDrag()
    return (
      directory() &&
      !!drag &&
      !invalidTransferTarget(
        { mode: "move", source: drag.source, items: drag.items },
        props.path,
      )
    )
  }

  return (
    <li>
      <div
        class="tree-row"
        data-move-path={directory() ? props.path : undefined}
        classList={{
          current: props.tree.selected() === props.path,
          "file-move-target": dropOver(),
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME)) return
          if (!canAcceptDrag()) return
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = e.altKey ? "copy" : "move"
          if (!dropOver()) {
            setDropOver(true)
            if (directory() && !expanded()) {
              expandTimer = window.setTimeout(() => toggle(true), 650)
            }
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            clearDrop()
          }
        }}
        onDrop={(e) => {
          if (!e.dataTransfer?.types.includes(DESKTOP_DRAG_MIME)) return
          const drag = desktopDrag()
          clearDrop()
          if (!drag || !canAcceptDrag()) return
          e.preventDefault()
          e.stopPropagation()
          setDesktopDrag(undefined)
          if (e.altKey) {
            if (userCan("copy")) {
              void executeDesktopTransfer(
                { mode: "copy", source: drag.source, items: drag.items },
                props.path,
              )
            }
          } else if (e.shiftKey) {
            if (userCan("move")) {
              void executeDesktopTransfer(
                { mode: "move", source: drag.source, items: drag.items },
                props.path,
              )
            }
          } else {
            setPendingDrop({
              source: drag.source,
              target: standardizePath(props.path),
              items: drag.items,
            })
          }
        }}
      >
        <Show when={directory()} fallback={<span class="tree-indent" />}>
          <button
            type="button"
            class="tree-toggle"
            aria-label={props.label}
            aria-expanded={expanded()}
            onClick={() => toggle()}
          >
            <TbChevronRight />
          </button>
        </Show>
        <button
          type="button"
          class="tree-name"
          title={props.path}
          aria-expanded={directory() ? expanded() : undefined}
          onClick={() => {
            if (directory() && !expanded()) toggle(true)
            props.onOpenPath(props.path, "current")
          }}
          onMouseDown={(event) => {
            if (event.button === 1) event.preventDefault()
          }}
          on:auxclick={(event) => {
            if (event.button === 1) {
              event.preventDefault()
              props.onOpenPath(props.path, "new")
            }
          }}
        >
          <Show when={props.obj} fallback={<TbFolder />}>
            {(obj) => <FileGlyph obj={obj()} size={18} />}
          </Show>
          <span>{props.label}</span>
        </button>
      </div>
      <Show when={expanded() && dir}>
        {(node) => (
          <ul aria-busy={node().loading()}>
            <For
              each={node()
                .items()
                .slice(0, node().visible())
                .filter((o) => !isHidePath(pathJoin(props.path, o.name)))}
            >
              {(o) => (
                <DesktopTreeNode
                  tree={props.tree}
                  obj={o}
                  path={pathJoin(props.path, o.name)}
                  label={o.name}
                  onOpenPath={props.onOpenPath}
                />
              )}
            </For>
            <Show when={node().error()}>
              <li>
                <button
                  type="button"
                  title={node().error()}
                  onClick={() => props.tree.load(props.path)}
                >
                  {t("home.workspace.retry")}
                </button>
              </li>
            </Show>
            <Show
              when={
                !node().error() &&
                !node().loading() &&
                Math.min(node().items().length, node().visible()) <
                  node().total()
              }
            >
              <li>
                <button
                  type="button"
                  onClick={() => props.tree.more(props.path)}
                >
                  {t("home.load_more")}
                </button>
              </li>
            </Show>
            <Show when={node().loading()}>
              <li aria-live="polite" class="tree-empty">
                …
              </li>
            </Show>
            <Show
              when={
                !node().loading() && !node().error() && !node().items().length
              }
            >
              <li class="tree-empty">{t("home.workspace.empty")}</li>
            </Show>
          </ul>
        )}
      </Show>
    </li>
  )
}

export function DesktopWindowTree(props: {
  width: number
  currentDir: string
  onOpenPath: (path: string, target: "current" | "new") => void
}) {
  const t = useT()
  let container!: HTMLDivElement
  const tree = createFileTree({
    container: () => container,
    root: "/",
  })
  tree.toggle("/", true)

  createEffect(
    on(
      () => props.currentDir,
      (dir) => {
        if (!dir) return
        void tree.reveal(standardizePath(dir), true)
      },
    ),
  )

  return (
    <aside
      ref={container}
      class="desktop-window-tree file-sidebar"
      style={{ width: `${props.width}px` }}
      aria-label={t("home.workspace.file_tree")}
    >
      <div class="tree-heading">
        <strong>{t("home.workspace.file_tree")}</strong>
        <button
          type="button"
          title={t("home.workspace.locate_folder")}
          aria-label={t("home.workspace.locate_folder")}
          disabled={!props.currentDir}
          onClick={() => {
            if (props.currentDir) {
              void tree.reveal(standardizePath(props.currentDir), false)
            }
          }}
        >
          <TbCurrentLocation />
        </button>
        <button
          type="button"
          title={t("home.toolbar.refresh")}
          aria-label={t("home.toolbar.refresh")}
          onClick={() => tree.reset()}
        >
          <TbRefresh />
        </button>
      </div>
      <div class="desktop-tree-scroll">
        <Show when={tree.version()} keyed>
          {(_v) => (
            <ul class="file-tree">
              <DesktopTreeNode
                tree={tree}
                path="/"
                label={t("home.workspace.all_files")}
                onOpenPath={props.onOpenPath}
              />
            </ul>
          )}
        </Show>
      </div>
    </aside>
  )
}
