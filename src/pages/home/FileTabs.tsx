import { BackTop } from "./toolbar/BackTop"
import { useLocation, useNavigate } from "@solidjs/router"
import { For, createEffect, createSignal, on, onCleanup } from "solid-js"
import { createStore } from "solid-js/store"
import { TbFolder, TbPlus, TbX } from "solid-icons/tb"
import { setHistoryTab } from "~/utils/fileTabHistory"
import { useFileTabs, useRouter, useT } from "~/hooks"
import { bus, encodePath, joinBase, trimBase } from "~/utils"

let sequence = Date.now()

export const FileTabs = () => {
  const t = useT()
  const location = useLocation<{ fileTab: number }>()
  const navigate = useNavigate()
  const { pathname, isShare } = useRouter()
  const root = isShare() ? pathname().split("/").slice(0, 3).join("/") : "/"
  const url = () => location.pathname + location.search + location.hash
  const initial = ++sequence
  const [tabs, setTabs] = createStore([{ id: initial, url: url() }])
  const [closing, setClosing] = createSignal<number[]>([])
  const liveTabs = () => tabs.filter((tab) => !closing().includes(tab.id))
  const [active, setActive] = createSignal(initial)
  const [dragged, setDragged] = createSignal<number>()
  const [insertAt, setInsertAt] = createSignal<number>()
  const resetDrag = () => {
    setDragged(undefined)
    setInsertAt(undefined)
  }
  const dragOver = (event: DragEvent & { currentTarget: HTMLDivElement }) => {
    if (dragged() === undefined || !event.dataTransfer) return
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
    const list = event.currentTarget
    const bounds = list.getBoundingClientRect()
    if (event.clientX < bounds.left + 24) list.scrollLeft -= 20
    if (event.clientX > bounds.right - 24) list.scrollLeft += 20
    const index = Array.from(list.children).findIndex((item) => {
      const rect = item.getBoundingClientRect()
      return event.clientX < rect.left + rect.width / 2
    })
    setInsertAt(index < 0 ? tabs.length : index)
  }
  const drop = (event: DragEvent) => {
    const from = tabs.findIndex((tab) => tab.id === dragged())
    const slot = insertAt()
    if (from < 0 || slot === undefined) return
    event.preventDefault()
    resetDrag()
    const next = tabs.slice()
    const [tab] = next.splice(from, 1)
    next.splice(slot > from ? slot - 1 : slot, 0, tab)
    setTabs(next)
    reveal(tab.id)
  }
  const label = (href: string) => {
    const path = trimBase(decodeURIComponent(href.split(/[?#]/)[0]))
    return path === root
      ? t(isShare() ? "manage.sidemenu.shares" : "home.workspace.all_files")
      : path.split("/").filter(Boolean).pop()
  }
  const { openPath } = useFileTabs()
  window.OpenListTabs = { openPath }
  setHistoryTab(initial)
  history.replaceState({ ...history.state, fileTab: initial }, "")
  onCleanup(() => {
    setHistoryTab(undefined)
    if (window.OpenListTabs?.openPath === openPath) delete window.OpenListTabs
  })

  let committedTab = initial
  createEffect(
    on([url, () => location.state?.fileTab], ([value, owner]) => {
      // Back/forward must select the owning tab before updating its URL.
      const tab = liveTabs().find((item) => item.id === owner)
      const id = tab?.id ?? active()
      if (committedTab !== id) bus.emit("tree-tab", pathname())
      committedTab = id
      setHistoryTab(id)
      setActive(id)
      setTabs((item) => item.id === id, "url", value)
      if (tab) requestAnimationFrame(() => reveal(id))
    }),
  )
  const activate = (tab: { id: number; url: string }, replace = false) => {
    if (tab.id === active()) return
    // Another click can arrive before the router commits this transition.
    setActive(tab.id)
    navigate(tab.url, {
      state: { fileTab: tab.id },
      replace: replace || tab.url === url(),
      resolve: false,
    })
  }
  const reveal = (id: number) =>
    document
      .getElementById(`file-tab-${id}`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  const add = (href: string) => {
    const tab = { id: ++sequence, url: href }
    setTabs(tabs.length, tab)
    activate(tab)
  }
  const openFolder = ({ path, reuse }: { path: string; reuse?: boolean }) => {
    if (reuse) {
      const matches = liveTabs().filter(
        (tab) =>
          trimBase(decodeURIComponent(tab.url.split(/[?#]/)[0])).replace(
            /\/$/,
            "",
          ) === path.replace(/\/$/, ""),
      )
      const existing = matches.find((tab) => tab.id === active()) ?? matches[0]
      if (existing) return activate(existing)
    }
    add(joinBase(encodePath(path, true)))
  }
  bus.on("open-file-tab", openFolder)
  onCleanup(() => bus.off("open-file-tab", openFolder))
  const close = (id: number) => {
    const open = liveTabs()
    const index = open.findIndex((tab) => tab.id === id)
    if (index < 0 || open.length === 1) return
    const element = document
      .getElementById(`file-tab-${id}`)
      ?.closest<HTMLElement>(".file-tab-track")
    const width = element?.getBoundingClientRect().width ?? 0
    setClosing((ids) => [...ids, id])
    const next =
      active() === id ? (open[index + 1] ?? open[index - 1]) : undefined
    if (next) activate(next, true)
    document
      .getElementById(`file-tab-${next?.id ?? active()}`)
      ?.focus({ preventScroll: true })
    const remove = () => {
      setTabs(tabs.filter((tab) => tab.id !== id))
      setClosing((ids) => ids.filter((closingId) => closingId !== id))
    }
    if (
      !element ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      remove()
      return
    }
    const animation = element.animate(
      [{ width: `${width}px` }, { width: "0px" }],
      {
        duration: 180,
        easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
        fill: "forwards",
      },
    )
    void animation.finished.then(remove, remove)
  }
  return (
    <div class="file-tabs">
      <div
        role="tablist"
        aria-label={t("home.workspace.files")}
        class="file-tab-list"
        onDragOver={dragOver}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setInsertAt(undefined)
        }}
        onDrop={drop}
      >
        <For each={tabs}>
          {(tab, index) => (
            <div
              class="file-tab-track"
              classList={{
                dragging: dragged() === tab.id,
                "insert-before": insertAt() === index(),
                "insert-after":
                  insertAt() === tabs.length && index() === tabs.length - 1,
                entering: tab.id !== initial,
                closing: closing().includes(tab.id),
              }}
              inert={closing().includes(tab.id)}
              onAnimationEnd={() => {
                if (active() === tab.id) reveal(tab.id)
              }}
            >
              <div class="file-tab-clip">
                <div
                  class="file-tab"
                  classList={{ active: active() === tab.id }}
                >
                  <button
                    role="tab"
                    draggable={liveTabs().length > 1}
                    onDragStart={(event) => {
                      if (!event.dataTransfer) return
                      event.dataTransfer.effectAllowed = "move"
                      event.dataTransfer.setData(
                        "application/x-openlist-tab",
                        String(tab.id),
                      )
                      setDragged(tab.id)
                    }}
                    onDragEnd={resetDrag}
                    id={`file-tab-${tab.id}`}
                    aria-controls="file-workspace-panel"
                    aria-selected={active() === tab.id}
                    tabIndex={active() === tab.id ? 0 : -1}
                    title={decodeURIComponent(tab.url.split(/[?#]/)[0])}
                    onClick={() => activate(tab)}
                    onKeyDown={(e) => {
                      const open = liveTabs()
                      const index = open.findIndex((item) => item.id === tab.id)
                      const next = {
                        ArrowRight: (index + 1) % open.length,
                        ArrowLeft: (index + open.length - 1) % open.length,
                        Home: 0,
                        End: open.length - 1,
                      }[e.key]
                      if (e.key === "Delete") {
                        e.preventDefault()
                        close(tab.id)
                        return
                      }
                      if (next === undefined) return
                      e.preventDefault()
                      activate(open[next])
                      document
                        .getElementById(`file-tab-${open[next].id}`)
                        ?.focus()
                    }}
                  >
                    <TbFolder />
                    <span>{label(tab.url)}</span>
                  </button>
                  <div
                    class="file-tab-close-slot"
                    classList={{
                      collapsed:
                        liveTabs().length === 1 && !closing().includes(tab.id),
                    }}
                    inert={
                      liveTabs().length === 1 && !closing().includes(tab.id)
                    }
                  >
                    <button
                      class="file-tab-close"
                      aria-label={
                        t("home.workspace.close_tab") + " · " + label(tab.url)
                      }
                      onClick={() => close(tab.id)}
                    >
                      <TbX />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </For>
      </div>
      <button
        class="file-tab-add"
        aria-label={t("home.workspace.new_tab")}
        title={t("home.workspace.new_tab")}
        onClick={() => openFolder({ path: root })}
      >
        <TbPlus />
      </button>
      <BackTop />
    </div>
  )
}
