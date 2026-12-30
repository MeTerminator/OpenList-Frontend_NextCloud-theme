import { FullScreenLoading, Markdown } from "~/components"
import { useRouter, useTitle } from "~/hooks"
import { getSetting } from "~/store"
import { notify } from "~/utils"
import { Body } from "./Body"
import { lazy, Show, Suspense } from "solid-js"
import { Sidebar } from "./Sidebar"
import { FileTabs } from "./FileTabs"
import { Header } from "./header/Header"
import { Toolbar } from "./toolbar/Toolbar"
import { desktopMode } from "./desktop/store"

const DesktopWorkspace = lazy(() => import("./desktop/DesktopWorkspace"))

const Index = () => {
  const { isShare, pathname } = useRouter()
  const scope = () =>
    isShare() ? pathname().split("/").slice(0, 3).join("/") : "/"
  useTitle(getSetting("site_title"))
  const announcement = getSetting("announcement")
  if (announcement) {
    notify.render(<Markdown children={announcement} />)
  }
  return (
    <Show
      when={!isShare() && desktopMode()}
      fallback={
        <div class="cloud-shell file-workspace">
          <Show when={isShare()}>
            <Header />
          </Show>
          <Toolbar />
          <div
            class="drive-frame"
            classList={{ "shared-workspace": isShare() }}
          >
            <Show when={scope()} keyed>
              {(root) => (
                <Show when={!isShare()}>
                  <Sidebar root={root} />
                </Show>
              )}
            </Show>
            <div class="workspace-main">
              <Show when={scope()} keyed>
                {(_scope) => <FileTabs />}
              </Show>
              <Body />
            </div>
          </div>
        </div>
      }
    >
      <div class="cloud-shell desktop-shell">
        <Suspense fallback={<FullScreenLoading />}>
          <DesktopWorkspace />
        </Suspense>
      </div>
    </Show>
  )
}

export default Index
