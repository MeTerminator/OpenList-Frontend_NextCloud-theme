import { BackTop } from "./toolbar/BackTop"
import { useLocation, useNavigate } from "@solidjs/router"
import { For, createEffect, createSignal, on, onCleanup } from "solid-js"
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
  const [closing, setClosing] = createSignal<number[]>([])
  const liveTabs = () => tabs.filter((tab) => !closing().includes(tab.id))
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
    requestAnimationFrame(() => reveal(tab.id))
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
    add(joinBase(encodePath(path)))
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
    if (active() === id) activate(open[index + 1] ?? open[index - 1])
    document
      .getElementById(`file-tab-${active()}`)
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
      >
        <For each={tabs}>
          {(tab) => (
            <div
              class="file-tab-track"
              classList={{
                entering: tab.id > 0,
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
                      document.getElementById(`file-tab-${active()}`)?.focus()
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
