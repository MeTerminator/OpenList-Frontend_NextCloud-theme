import { For, Show } from "solid-js"
import {
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@hope-ui/solid"
import { mediaEnabled, mediaTypeEnabled } from "~/store/media"
import { WorkspaceBrand } from "~/components/WorkspaceBrand"
import {
  TbBook,
  TbMovie,
  TbMusic,
  TbPhoto,
  TbApps,
  TbShare,
  TbSearch,
  TbUser,
} from "solid-icons/tb"
import { LinkWithBase } from "~/components"
import { MediaSidebarTrigger } from "~/components/MediaSidebar"
import { useRouter, useT } from "~/hooks"
import { getSetting, local, me, objStore, State } from "~/store"
import { UserMethods } from "~/types"
import { bus } from "~/utils"
import { isMac } from "~/utils/compatibility"
import "~/app/workspace.css"

const libraries = [
  { type: "video", route: "video", icon: TbMovie },
  { type: "music", route: "music", icon: TbMusic },
  { type: "image", route: "image", icon: TbPhoto },
  { type: "book", route: "books", icon: TbBook },
] as const

export const Header = (props: { flush?: boolean } = {}) => {
  const t = useT()
  const { pathname, isShare, to } = useRouter()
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
        <Show
          when={
            !props.flush &&
            !isShare() &&
            (mediaEnabled() || !UserMethods.is_guest(me()))
          }
        >
          <Menu placement="bottom-end">
            <MenuTrigger
              as={IconButton}
              class="cloud-apps"
              aria-label={t("home.workspace.navigation")}
              icon={<TbApps />}
            />
            <MenuContent>
              <Show when={!UserMethods.is_guest(me())}>
                <MenuItem
                  icon={<TbShare />}
                  onSelect={() => to("/@manage/shares")}
                >
                  {t("manage.sidemenu.shares")}
                </MenuItem>
              </Show>
              <For
                each={libraries.filter(
                  (item) => mediaEnabled() && mediaTypeEnabled(item.type),
                )}
              >
                {(item) => (
                  <MenuItem
                    icon={<item.icon />}
                    onSelect={() => to(`/@media/${item.route}`)}
                  >
                    {t(`home.media.nav_${item.type}`)}
                  </MenuItem>
                )}
              </For>
            </MenuContent>
          </Menu>
        </Show>
        <Show
          when={
            !props.flush &&
            objStore.state === State.Folder &&
            getSetting("search_index") !== "none"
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
