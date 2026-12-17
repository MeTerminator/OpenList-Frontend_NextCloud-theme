import { For, Show, createEffect, createSignal, on, onCleanup } from "solid-js"
import {
  TbChevronRight,
  TbFolder,
  TbFolders,
  TbSettings,
  TbShare,
  TbRefresh,
} from "solid-icons/tb"
import { folderTabEvents, useFileTabs, useRouter, useT, useUtil } from "~/hooks"
import { me, password } from "~/store"
import { Obj, UserMethods } from "~/types"
import { bus, fsList, pathJoin } from "~/utils"
import { WorkspaceBrand } from "~/components/WorkspaceBrand"
import { WorkspaceSearch } from "./header/Header"
import { FileGlyph } from "./folder/FileGlyph"

function TreeNode(props: {
  path: string
  obj?: Obj
  label: string
  openTab: (path: string, reuse?: boolean) => void
}) {
  const t = useT()
  const { pathname } = useRouter()
  const { isHidePath } = useUtil()
  const directory = () => !props.obj || props.obj.is_dir
  const [expanded, setExpanded] = createSignal(!props.obj)
  const [items, setItems] = createSignal<Obj[]>([])
  const [total, setTotal] = createSignal(0)
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal("")
  let page = 0
  let generation = 0
  const load = async (reset = false) => {
    if (!reset && loading()) return
    const id = ++generation
    const next = reset ? 1 : page + 1
    setLoading(true)
    setError("")
    const resp = await fsList(props.path, password(), next, 50)
    if (id !== generation) return
    setLoading(false)
    if (resp.code !== 200) {
      setError(resp.message || t("home.workspace.retry"))
      return
    }
    const children = resp.data.content || []
    page = next
    setItems((prev) => (next === 1 ? children : [...prev, ...children]))
    setTotal(children.length ? resp.data.total : 0)
  }
  createEffect(
    on(expanded, (open) => {
      if (open && !page) void load(true)
    }),
  )
  const refresh = (paths: string[]) => {
    if (!paths.includes(props.path)) return
    page = 0
    if (expanded()) void load(true)
    else {
      generation++
      setLoading(false)
    }
  }
  bus.on("tree-refresh", refresh)
  onCleanup(() => {
    generation++
    bus.off("tree-refresh", refresh)
  })
  return (
    <li>
      <div
        class="tree-row"
        data-move-path={directory() ? props.path : undefined}
        classList={{ current: pathname() === props.path }}
      >
        <Show when={directory()} fallback={<span class="tree-indent" />}>
          <button
            class="tree-toggle"
            aria-label={props.label}
            aria-expanded={expanded()}
            onClick={() => setExpanded(!expanded())}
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
            else if (event.detail === 1) setExpanded(!expanded())
          }}
          onDblClick={() => {
            if (directory()) {
              setExpanded(true)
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
      <Show when={expanded()}>
        <ul aria-busy={loading()}>
          <For
            each={items().filter(
              (o) => !isHidePath(pathJoin(props.path, o.name)),
            )}
          >
            {(o) => (
              <TreeNode
                obj={o}
                path={pathJoin(props.path, o.name)}
                label={o.name}
                openTab={props.openTab}
              />
            )}
          </For>
          <Show when={error()}>
            <li>
              <button title={error()} onClick={() => load(page === 0)}>
                {t("home.workspace.retry")}
              </button>
            </li>
          </Show>
          <Show when={!error() && !loading() && items().length < total()}>
            <li>
              <button onClick={() => load()}>{t("home.load_more")}</button>
            </li>
          </Show>
          <Show when={loading()}>
            <li aria-live="polite">…</li>
          </Show>
          <Show when={!loading() && !error() && !items().length}>
            <li class="tree-empty">{t("home.workspace.empty")}</li>
          </Show>
        </ul>
      </Show>
    </li>
  )
}

export function Sidebar(props: { root: string }) {
  const t = useT()
  const { isShare, to } = useRouter()
  const [mobileOpen, setMobileOpen] = createSignal(false)
  const [version, setVersion] = createSignal(1)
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
              aria-label={t("home.toolbar.refresh")}
              onClick={() => setVersion((v) => v + 1)}
            >
              <TbRefresh />
            </button>
          </div>
          <Show when={version()} keyed>
            {(_version) => (
              <ul class="file-tree">
                <TreeNode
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
      </footer>
    </aside>
  )
}
