import { For, Show, createEffect, createSignal, on, onCleanup } from "solid-js"
import {
  TbChevronRight,
  TbCurrentLocation,
  TbDeviceDesktop,
  TbFolder,
  TbFolders,
  TbSettings,
  TbShare,
  TbRefresh,
} from "solid-icons/tb"
import { folderTabEvents, useFileTabs, useRouter, useT, useUtil } from "~/hooks"
import { me, objStore, originalObjs, State } from "~/store"
import { Obj, UserMethods } from "~/types"
import { bus, pathDir, pathJoin, standardizePath } from "~/utils"
import { WorkspaceBrand } from "~/components/WorkspaceBrand"
import { WorkspaceSearch } from "./header/Header"
import { currentLang } from "~/app/i18n"
import { createFileTree } from "./fileTree"
import { FileGlyph } from "./folder/FileGlyph"
import { setDesktopMode } from "./desktop/store"

function TreeNode(props: {
  path: string
  tree: ReturnType<typeof createFileTree>
  obj?: Obj
  label: string
  openTab: (path: string, reuse?: boolean) => void
}) {
  const t = useT()
  const { isHidePath } = useUtil()
  const directory = () => !props.obj || props.obj.is_dir
  const dir = directory() ? props.tree.get(props.path) : undefined
  const expanded = () => dir?.expanded() ?? false
  const toggle = (open?: boolean) => props.tree.toggle(props.path, open)
  return (
    <li>
      <div
        class="tree-row"
        data-move-path={directory() ? props.path : undefined}
        classList={{ current: props.tree.selected() === props.path }}
      >
        <Show when={directory()} fallback={<span class="tree-indent" />}>
          <button
            class="tree-toggle"
            aria-label={props.label}
            aria-expanded={expanded()}
            onClick={() => toggle()}
          >
            <TbChevronRight />
          </button>
        </Show>
        <button
          class="tree-name"
          title={t("home.workspace.open_tab") + " · " + props.path}
          aria-expanded={directory() ? expanded() : undefined}
          onClick={(event) => {
            if (!directory() || event.detail === 0)
              props.openTab(props.path, directory())
            else if (event.detail === 1) toggle()
          }}
          onDblClick={() => {
            if (directory()) {
              toggle(true)
              props.openTab(props.path, true)
            }
          }}
          onMouseDown={(event) => {
            if (event.button === 1) event.preventDefault()
          }}
          on:auxclick={(event) => {
            if (event.button === 1) {
              event.preventDefault()
              props.openTab(props.path)
            }
          }}
        >
          <Show when={props.obj} fallback={<TbFolder />}>
            {(obj) => <FileGlyph obj={obj()} size={21} />}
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
                <TreeNode
                  tree={props.tree}
                  obj={o}
                  path={pathJoin(props.path, o.name)}
                  label={o.name}
                  openTab={props.openTab}
                />
              )}
            </For>
            <Show when={node().error()}>
              <li>
                <button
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
                <button onClick={() => props.tree.more(props.path)}>
                  {t("home.load_more")}
                </button>
              </li>
            </Show>
            <Show when={node().loading()}>
              <li aria-live="polite">…</li>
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

export function Sidebar(props: { root: string }) {
  const t = useT()
  const { isShare, to, pathname } = useRouter()
  const [mobileOpen, setMobileOpen] = createSignal(false)
  const tree = createFileTree()
  const [current, setCurrent] = createSignal("")
  const locateLabel = () =>
    currentLang().startsWith("zh")
      ? "定位当前目录"
      : t("home.workspace.locate_folder")
  let readyPath: string | undefined
  let switchedPath: string | undefined
  const switched = (path: string) => {
    tree.cancel()
    if (readyPath === path && current()) {
      locate(true)
      return
    }
    switchedPath = path
  }
  const locate = (cachedOnly = false) => {
    if (!current()) return
    const listing =
      objStore.state === State.Folder &&
      originalObjs().length === objStore.total
        ? originalObjs()
        : undefined
    void tree.reveal(current(), cachedOnly, listing)
  }
  const ready = (path: string) => {
    if (pathname() !== path) return
    readyPath = path
    const cachedOnly = switchedPath === path
    switchedPath = undefined
    if (objStore.state === State.File) setCurrent(pathDir(path) || "/")
    else if (objStore.state === State.Folder) setCurrent(standardizePath(path))
    else return
    locate(cachedOnly)
  }
  createEffect(
    on(pathname, (path) => {
      if (switchedPath !== path) switchedPath = undefined
      readyPath = undefined
      tree.cancel()
      setCurrent("")
    }),
  )
  bus.on("tree-tab", switched)
  bus.on("tree-ready", ready)
  onCleanup(() => {
    bus.off("tree-tab", switched)
    bus.off("tree-ready", ready)
  })
  tree.toggle(props.root, true)
  const { openPath } = useFileTabs()
  const openTab = (path: string, reuse = false) => {
    openPath(path, reuse ? "reuse" : "new")
    setMobileOpen(false)
  }
  const rootLabel = () =>
    t(isShare() ? "manage.sidemenu.shares" : "home.workspace.all_files")
  return (
    <aside class="sidebar-column" aria-label={t("home.workspace.navigation")}>
      <div class="file-sidebar">
        <div class="sidebar-identity">
          <WorkspaceBrand href={props.root} />
          <Show when={!isShare()}>
            <button
              type="button"
              class="desktop-mode-toggle"
              title={t("home.desktop.enter")}
              aria-label={t("home.desktop.enter")}
              onClick={() => setDesktopMode(true)}
            >
              <TbDeviceDesktop />
            </button>
          </Show>
          <button
            class="sidebar-mobile"
            aria-expanded={mobileOpen()}
            aria-controls="file-sidebar-content"
            onClick={() => setMobileOpen(!mobileOpen())}
          >
            <TbFolders />
            {t("home.workspace.file_tree")}
          </button>
        </div>
        <div id="file-sidebar-content" classList={{ open: mobileOpen() }}>
          <nav>
            <button
              data-move-path={props.root}
              {...folderTabEvents(() => props.root)}
              onClick={() => openTab(props.root, true)}
            >
              <TbFolder />
              {rootLabel()}
            </button>
            <Show when={!isShare() && !UserMethods.is_guest(me())}>
              <button onClick={() => to("/@manage/shares")}>
                <TbShare />
                {t("manage.sidemenu.shares")}
              </button>
            </Show>
            <button
              onClick={() => {
                setMobileOpen(false)
                to("/@manage")
              }}
            >
              <TbSettings />
              {t("home.footer.manage")}
            </button>
            <WorkspaceSearch />
          </nav>
          <div class="tree-heading">
            <strong>{t("home.workspace.file_tree")}</strong>
            <button
              title={locateLabel()}
              aria-label={locateLabel()}
              disabled={!current()}
              onClick={() => locate()}
            >
              <TbCurrentLocation />
            </button>
            <button
              aria-label={t("home.toolbar.refresh")}
              onClick={() => tree.reset()}
            >
              <TbRefresh />
            </button>
          </div>
          <Show when={tree.version()} keyed>
            {(_version) => (
              <ul class="file-tree">
                <TreeNode
                  tree={tree}
                  path={props.root}
                  label={rootLabel()}
                  openTab={openTab}
                />
              </ul>
            )}
          </Show>
        </div>
      </div>
      <footer class="sidebar-credit" classList={{ open: mobileOpen() }}>
        <a
          href="https://github.com/OpenListTeam/OpenList"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("home.footer.powered_by")}
        </a>
        <span aria-hidden="true"> | </span>
        <a
          href="https://github.com/MeTerminator/OpenList-Frontend_NextCloud-theme/"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("home.workspace.theme_repo")}
        </a>
      </footer>
    </aside>
  )
}
