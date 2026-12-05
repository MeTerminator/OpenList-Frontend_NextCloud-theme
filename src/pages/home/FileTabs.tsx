import { useLocation, useNavigate } from "@solidjs/router"
import { For, Show, createEffect, createSignal, on, onCleanup } from "solid-js"
import { createStore } from "solid-js/store"
import { TbFolder, TbPlus, TbX } from "solid-icons/tb"
import { useRouter, useT } from "~/hooks"
import { bus, encodePath, joinBase, trimBase } from "~/utils"

export const FileTabs = () => {
  const t = useT()
  const location = useLocation()
  const navigate = useNavigate()
  const { pathname, isShare } = useRouter()
  const root = isShare() ? pathname().split("/").slice(0, 3).join("/") : "/"
  const url = () => location.pathname + location.search + location.hash
  let sequence = 0
  const [tabs, setTabs] = createStore([{ id: sequence, url: url() }])
  const [active, setActive] = createSignal(sequence)
  const label = (href: string) => {
    const path = trimBase(decodeURIComponent(href.split(/[?#]/)[0]))
    return path === root
      ? t(isShare() ? "manage.sidemenu.shares" : "home.workspace.all_files")
      : path.split("/").filter(Boolean).pop()
  }
  createEffect(
    on(url, (value) => setTabs((tab) => tab.id === active(), "url", value)),
  )
  const activate = (tab: { id: number; url: string }) => {
    setActive(tab.id)
    if (tab.url !== url()) navigate(tab.url)
    requestAnimationFrame(() =>
      document
        .getElementById(`file-tab-${tab.id}`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
    )
  }
  const add = (href: string) => {
    const tab = { id: ++sequence, url: href }
    setTabs(tabs.length, tab)
    activate(tab)
  }
  const openFolder = (path: string) => add(joinBase(encodePath(path)))
  bus.on("open-file-tab", openFolder)
  onCleanup(() => bus.off("open-file-tab", openFolder))
  const close = (id: number) => {
    if (tabs.length === 1) return
    const i = tabs.findIndex((tab) => tab.id === id)
    if (active() === id) activate(tabs[i + 1] ?? tabs[i - 1])
    setTabs(tabs.filter((tab) => tab.id !== id))
    document.getElementById(`file-tab-${active()}`)?.focus()
  }
  return (
    <div class="file-tabs">
      <div
        role="tablist"
        aria-label={t("home.workspace.files")}
        class="file-tab-list"
      >
        <For each={tabs}>
          {(tab, index) => (
            <div class="file-tab" classList={{ active: active() === tab.id }}>
              <button
                role="tab"
                id={`file-tab-${tab.id}`}
                aria-controls="file-workspace-panel"
                aria-selected={active() === tab.id}
                tabIndex={active() === tab.id ? 0 : -1}
                title={decodeURIComponent(tab.url.split(/[?#]/)[0])}
                onClick={() => activate(tab)}
                onKeyDown={(e) => {
                  const next = {
                    ArrowRight: (index() + 1) % tabs.length,
                    ArrowLeft: (index() + tabs.length - 1) % tabs.length,
                    Home: 0,
                    End: tabs.length - 1,
                  }[e.key]
                  if (e.key === "Delete") {
                    e.preventDefault()
                    close(tab.id)
                    return
                  }
                  if (next === undefined) return
                  e.preventDefault()
                  activate(tabs[next])
                  document.getElementById(`file-tab-${active()}`)?.focus()
                }}
              >
                <TbFolder />
                <span>{label(tab.url)}</span>
              </button>
              <Show when={tabs.length > 1}>
                <button
                  class="file-tab-close"
                  aria-label={
                    t("home.workspace.close_tab") + " · " + label(tab.url)
                  }
                  onClick={() => close(tab.id)}
                >
                  <TbX />
                </button>
              </Show>
            </div>
          )}
        </For>
      </div>
      <button
        class="file-tab-add"
        aria-label={t("home.workspace.new_tab")}
        title={t("home.workspace.new_tab")}
        onClick={() => openFolder(root)}
      >
        <TbPlus />
      </button>
    </div>
  )
}
