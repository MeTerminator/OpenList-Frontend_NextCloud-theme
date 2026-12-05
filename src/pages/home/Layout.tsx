import { Markdown } from "~/components"
import { useRouter, useTitle } from "~/hooks"
import { getSetting } from "~/store"
import { notify } from "~/utils"
import { Body } from "./Body"
import { Show } from "solid-js"
import { Sidebar } from "./Sidebar"
import { FileTabs } from "./FileTabs"
import { Header } from "./header/Header"
import { Toolbar } from "./toolbar/Toolbar"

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
    <div class="cloud-shell">
      <Header />
      <Toolbar />
      <div class="drive-frame">
        <Show when={scope()} keyed>
          {(root) => <Sidebar root={root} />}
        </Show>
        <div class="workspace-main">
          <Show when={scope()} keyed>
            {(_scope) => <FileTabs />}
          </Show>
          <Body />
        </div>
      </div>
    </div>
  )
}

export default Index
