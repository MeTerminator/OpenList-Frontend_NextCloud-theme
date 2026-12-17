import { Show } from "solid-js"
import { WorkspaceBrand } from "~/components/WorkspaceBrand"
import { workspaceHook } from "../workspaceHook"
import { TbWorld, TbSearch, TbUser } from "solid-icons/tb"
import { LinkWithBase } from "~/components"
import { MediaSidebarTrigger } from "~/components/MediaSidebar"
import { useRouter, useT } from "~/hooks"
import { getSetting, local, me, objStore, State } from "~/store"
import { UserMethods } from "~/types"
import { bus } from "~/utils"
import { isMac } from "~/utils/compatibility"
import "~/app/workspace.css"

export const WorkspaceSearch = () => {
  const t = useT()
  return (
    <Show
      when={
        objStore.state === State.Folder && getSetting("search_index") !== "none"
      }
    >
      <button
        class="cloud-search"
        onClick={() => bus.emit("tool", "search")}
        aria-label={t("home.search.search")}
      >
        <TbSearch />
        <span>{t("home.search.search")}</span>
        <kbd>{isMac ? "⌘ K" : "Ctrl K"}</kbd>
      </button>
    </Show>
  )
}

export const Header = (props: { flush?: boolean } = {}) => {
  const t = useT()
  const { pathname, isShare } = useRouter()
  const account = () =>
    t(UserMethods.is_guest(me()) ? "login.login" : "home.footer.manage")
  return (
    <header
      class="header cloud-header"
      classList={{ sticky: local.position_of_header_navbar === "sticky" }}
    >
      <Show when={props.flush}>
        <MediaSidebarTrigger />
      </Show>
      <WorkspaceBrand
        href={isShare() ? pathname().split("/").slice(0, 3).join("/") : "/"}
      />
      <div class="cloud-header-actions">
        <Show when={!props.flush}>
          <WorkspaceSearch />
        </Show>
        <Show when={workspaceHook()?.website}>
          {(site) => (
            <a
              class="cloud-account"
              href={site().href}
              target="_blank"
              rel="noopener noreferrer"
              title={site().name}
              aria-label={site().name}
            >
              <TbWorld />
            </a>
          )}
        </Show>
        <LinkWithBase
          class="cloud-account"
          href={UserMethods.is_guest(me()) ? "/@login" : "/@manage"}
          aria-label={account()}
          title={account()}
        >
          <TbUser />
        </LinkWithBase>
      </div>
    </header>
  )
}
