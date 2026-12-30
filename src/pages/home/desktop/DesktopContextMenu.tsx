import { Show, createEffect, createSignal, onCleanup } from "solid-js"
import { Portal } from "solid-js/web"
import {
  TbAppWindow,
  TbClipboard,
  TbClipboardCheck,
  TbCopy,
  TbDownload,
  TbEdit,
  TbFilePlus,
  TbFolder,
  TbFolderPlus,
  TbLink,
  TbRefresh,
  TbScissors,
  TbShare,
  TbTrash,
  TbUpload,
} from "solid-icons/tb"
import { getLinkByDirAndObj, useT, useUtil } from "~/hooks"
import { userCan } from "~/store"
import { pathJoin } from "~/utils"
import {
  addTab,
  desktopClipboard,
  desktopMenu,
  invalidTransferTarget,
  navigateTab,
  openWindow,
  setDesktopMenu,
  setDesktopModal,
  stageDesktopClipboard,
  transferBusy,
} from "./store"

export function DesktopContextMenu() {
  const t = useT()
  const { copy } = useUtil()
  let menuRef: HTMLDivElement | undefined
  const [pos, setPos] = createSignal({ x: 0, y: 0 })

  const close = () => setDesktopMenu(undefined)

  createEffect(() => {
    const m = desktopMenu()
    if (!m) return
    setPos({ x: m.x, y: m.y })
    queueMicrotask(() => {
      if (!menuRef) return
      const rect = menuRef.getBoundingClientRect()
      const maxX = Math.max(8, window.innerWidth - rect.width - 8)
      const maxY = Math.max(8, window.innerHeight - rect.height - 8)
      setPos({
        x: Math.min(Math.max(8, m.x), maxX),
        y: Math.min(Math.max(8, m.y), maxY),
      })
    })
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef && !menuRef.contains(e.target as Node)) close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    const onResize = () => close()
    window.addEventListener("pointerdown", onPointerDown, true)
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("resize", onResize)
    onCleanup(() => {
      window.removeEventListener("pointerdown", onPointerDown, true)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("resize", onResize)
    })
  })

  return (
    <Show when={desktopMenu()}>
      {(menu) => {
        const isItemMenu = () => menu().items.length > 0
        const single = () =>
          menu().items.length === 1 ? menu().items[0] : undefined
        const canPaste = () => {
          const clip = desktopClipboard()
          return (
            !!clip &&
            menu().writable &&
            userCan(clip.mode) &&
            !transferBusy() &&
            !invalidTransferTarget(clip, menu().dir)
          )
        }
        const run = (fn: () => void) => {
          close()
          fn()
        }

        return (
          <Portal>
            <div
              ref={menuRef}
              class="desktop-context-menu"
              role="menu"
              style={{
                left: `${pos().x}px`,
                top: `${pos().y}px`,
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Show
                when={isItemMenu()}
                fallback={
                  <>
                    <Show when={canPaste()}>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          run(() =>
                            setDesktopModal({
                              type: "paste",
                              target: menu().dir,
                            }),
                          )
                        }
                      >
                        <TbClipboardCheck />
                        <span>{t("home.workspace.paste")}</span>
                      </button>
                      <div class="desktop-menu-sep" />
                    </Show>
                    <Show when={menu().writable}>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          run(() =>
                            setDesktopModal({
                              type: "mkdir",
                              windowId: menu().windowId,
                              dir: menu().dir,
                            }),
                          )
                        }
                      >
                        <TbFolderPlus />
                        <span>{t("home.toolbar.mkdir")}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          run(() =>
                            setDesktopModal({
                              type: "new_file",
                              windowId: menu().windowId,
                              dir: menu().dir,
                            }),
                          )
                        }
                      >
                        <TbFilePlus />
                        <span>{t("home.toolbar.new_file")}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => run(() => menu().onUpload())}
                      >
                        <TbUpload />
                        <span>{t("home.toolbar.upload")}</span>
                      </button>
                      <div class="desktop-menu-sep" />
                    </Show>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => run(() => menu().onRefresh())}
                    >
                      <TbRefresh />
                      <span>{t("home.toolbar.refresh")}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => run(() => menu().onSelectAll())}
                    >
                      <TbClipboard />
                      <span>{t("home.desktop.select_all")}</span>
                    </button>
                  </>
                }
              >
                <Show when={single()}>
                  {(item) => (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          run(() =>
                            navigateTab(
                              menu().windowId,
                              menu().tabId,
                              pathJoin(menu().dir, item().name),
                            ),
                          )
                        }
                      >
                        <TbFolder />
                        <span>{t("home.desktop.open")}</span>
                      </button>
                      <Show when={item().is_dir}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() =>
                            run(() =>
                              addTab(
                                menu().windowId,
                                pathJoin(menu().dir, item().name),
                                true,
                              ),
                            )
                          }
                        >
                          <TbFolderPlus />
                          <span>{t("home.workspace.open_tab")}</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() =>
                            run(() =>
                              openWindow(pathJoin(menu().dir, item().name)),
                            )
                          }
                        >
                          <TbAppWindow />
                          <span>{t("home.desktop.open_new_window")}</span>
                        </button>
                      </Show>
                      <div class="desktop-menu-sep" />
                    </>
                  )}
                </Show>

                <Show when={menu().writable && userCan("move")}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      run(() =>
                        stageDesktopClipboard(
                          "move",
                          menu().dir,
                          menu().items.map((o) => ({
                            name: o.name,
                            directory: o.is_dir,
                          })),
                        ),
                      )
                    }
                  >
                    <TbScissors />
                    <span>{t("home.workspace.cut")}</span>
                  </button>
                </Show>

                <Show when={userCan("copy")}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      run(() =>
                        stageDesktopClipboard(
                          "copy",
                          menu().dir,
                          menu().items.map((o) => ({
                            name: o.name,
                            directory: o.is_dir,
                          })),
                        ),
                      )
                    }
                  >
                    <TbCopy />
                    <span>{t("home.toolbar.copy")}</span>
                  </button>
                </Show>

                <Show when={single() && menu().writable && userCan("rename")}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      run(() =>
                        setDesktopModal({
                          type: "rename",
                          windowId: menu().windowId,
                          dir: menu().dir,
                          item: single()!,
                        }),
                      )
                    }
                  >
                    <TbEdit />
                    <span>{t("home.toolbar.rename")}</span>
                  </button>
                </Show>

                <Show when={menu().writable && userCan("delete")}>
                  <button
                    type="button"
                    class="danger"
                    role="menuitem"
                    onClick={() =>
                      run(() =>
                        setDesktopModal({
                          type: "delete",
                          windowId: menu().windowId,
                          dir: menu().dir,
                          items: menu().items,
                        }),
                      )
                    }
                  >
                    <TbTrash />
                    <span>{t("home.toolbar.delete")}</span>
                  </button>
                </Show>

                <div class="desktop-menu-sep" />

                <Show when={userCan("share")}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      run(() =>
                        setDesktopModal({
                          type: "share",
                          windowId: menu().windowId,
                          dir: menu().dir,
                          items: menu().items,
                        }),
                      )
                    }
                  >
                    <TbShare />
                    <span>{t("home.toolbar.share")}</span>
                  </button>
                </Show>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    run(() => {
                      const text = menu()
                        .items.map((o) =>
                          getLinkByDirAndObj(
                            menu().dir,
                            o,
                            o.is_dir ? "preview" : "direct",
                            false,
                            true,
                          ),
                        )
                        .join("\n")
                      if (text) copy(text)
                    })
                  }
                >
                  <TbLink />
                  <span>{t("home.toolbar.copy_link")}</span>
                </button>

                <Show when={menu().items.some((o) => !o.is_dir)}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      run(() => {
                        for (const o of menu().items) {
                          if (o.is_dir) continue
                          const url = getLinkByDirAndObj(
                            menu().dir,
                            o,
                            "direct",
                            false,
                            true,
                          )
                          window.open(url, "_blank")
                        }
                      })
                    }
                  >
                    <TbDownload />
                    <span>{t("home.toolbar.download")}</span>
                  </button>
                </Show>
              </Show>
            </div>
          </Portal>
        )
      }}
    </Show>
  )
}
