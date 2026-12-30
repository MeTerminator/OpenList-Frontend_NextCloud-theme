import { For, Show, createSignal, onCleanup } from "solid-js"
import {
  TbCloudUpload,
  TbFolder,
  TbFolderPlus,
  TbLayoutSidebar,
  TbLogout,
  TbSettings,
  TbShare,
} from "solid-icons/tb"
import { useFetch, useRouter, useT } from "~/hooks"
import { me } from "~/store"
import { PResp, UserMethods } from "~/types"
import { changeToken, handleResp, notify, r } from "~/utils"
import {
  activeWindowId,
  closeWindow,
  desktopDrag,
  focusWindow,
  getActiveTab,
  openWindow,
  toggleDockWindow,
  windows,
} from "./store"

export function DesktopDock(props: {
  uploadStatus: { total: number; active: number; done: number; open: boolean }
  onToggleUpload: () => void
  onExitDesktop: () => void
  onNavigateGlobal: (path: string) => void
}) {
  const t = useT()
  const { to } = useRouter()
  const [logoutLoading, logoutReq] = useFetch((): PResp<any> =>
    r.get("/auth/logout"),
  )
  const [hoverWin, setHoverWin] = createSignal<string>()
  let hoverTimer: number | undefined
  onCleanup(() => clearTimeout(hoverTimer))

  const handleLogout = async () => {
    if (UserMethods.is_guest(me())) {
      to(`/@login?redirect=${encodeURIComponent(location.pathname)}`)
      return
    }
    handleResp(await logoutReq(), () => {
      changeToken()
      notify.success(t("manage.logout_success"))
      to(`/@login?redirect=${encodeURIComponent(location.pathname)}`)
    })
  }

  const windowTitle = (win: (typeof windows)[number]) => {
    const tab = getActiveTab(win)
    const label = tab?.path === "/" ? t("home.workspace.all_files") : tab?.path
    return `${t("home.desktop.file_manager")} #${win.number}${label ? ` · ${label}` : ""}`
  }

  const startHoverFocus = (id: string) => {
    if (!desktopDrag() || hoverWin() === id) return
    clearTimeout(hoverTimer)
    setHoverWin(id)
    hoverTimer = window.setTimeout(() => {
      if (desktopDrag()) focusWindow(id)
    }, 450)
  }

  const stopHoverFocus = () => {
    clearTimeout(hoverTimer)
    setHoverWin(undefined)
  }

  return (
    <aside class="desktop-dock" aria-label={t("home.workspace.navigation")}>
      <div class="desktop-dock-top">
        <button
          type="button"
          class="desktop-dock-btn desktop-dock-new"
          title={t("home.desktop.new_window")}
          aria-label={t("home.desktop.new_window")}
          onClick={() => openWindow("/")}
        >
          <TbFolderPlus />
        </button>

        <div class="desktop-dock-divider" role="separator" />

        <div class="desktop-dock-windows">
          <For each={windows}>
            {(win) => {
              const isActive = () =>
                activeWindowId() === win.id && !win.minimized
              return (
                <button
                  type="button"
                  class="desktop-dock-btn desktop-dock-win"
                  classList={{
                    active: isActive(),
                    minimized: win.minimized,
                    "drag-hover": hoverWin() === win.id,
                  }}
                  title={windowTitle(win)}
                  aria-label={windowTitle(win)}
                  aria-pressed={isActive()}
                  onClick={() => toggleDockWindow(win.id)}
                  onMouseDown={(e) => {
                    if (e.button === 1) e.preventDefault()
                  }}
                  onAuxClick={(e) => {
                    if (e.button === 1) {
                      e.preventDefault()
                      closeWindow(win.id)
                    }
                  }}
                  onDragOver={(e) => {
                    if (!desktopDrag()) return
                    e.preventDefault()
                    startHoverFocus(win.id)
                  }}
                  onDragLeave={stopHoverFocus}
                  onDrop={stopHoverFocus}
                >
                  <span class="desktop-dock-folder">
                    <TbFolder />
                  </span>
                  <Show when={windows.length > 1}>
                    <span class="desktop-dock-num">{win.number}</span>
                  </Show>
                </button>
              )
            }}
          </For>
        </div>
      </div>

      <div class="desktop-dock-bottom">
        <button
          type="button"
          class="desktop-dock-btn"
          classList={{ active: props.uploadStatus.open }}
          title={t("home.desktop.upload_list")}
          aria-label={t("home.desktop.upload_list")}
          onClick={() => props.onToggleUpload()}
        >
          <TbCloudUpload />
          <Show when={props.uploadStatus.active > 0}>
            <span class="desktop-dock-badge">{props.uploadStatus.active}</span>
          </Show>
        </button>

        <Show when={!UserMethods.is_guest(me())}>
          <button
            type="button"
            class="desktop-dock-btn"
            title={t("home.desktop.shares")}
            aria-label={t("home.desktop.shares")}
            onClick={() => props.onNavigateGlobal("/@manage/shares")}
          >
            <TbShare />
          </button>
        </Show>

        <button
          type="button"
          class="desktop-dock-btn"
          title={t("home.desktop.manage")}
          aria-label={t("home.desktop.manage")}
          onClick={() => props.onNavigateGlobal("/@manage")}
        >
          <TbSettings />
        </button>

        <button
          type="button"
          class="desktop-dock-btn"
          title={t("home.desktop.exit")}
          aria-label={t("home.desktop.exit")}
          onClick={() => props.onExitDesktop()}
        >
          <TbLayoutSidebar />
        </button>

        <button
          type="button"
          class="desktop-dock-btn desktop-dock-logout"
          title={t(
            UserMethods.is_guest(me()) ? "login.login" : "home.desktop.logout",
          )}
          aria-label={t(
            UserMethods.is_guest(me()) ? "login.login" : "home.desktop.logout",
          )}
          disabled={logoutLoading()}
          onClick={handleLogout}
        >
          <TbLogout />
        </button>
      </div>
    </aside>
  )
}
