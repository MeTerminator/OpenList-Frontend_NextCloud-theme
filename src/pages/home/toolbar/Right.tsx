import { IconButton, Menu, MenuContent, MenuTrigger } from "@hope-ui/solid"
import { createMemo, Show } from "solid-js"
import { ToolItem } from "./Icon"
import { TbDots } from "solid-icons/tb"
import { objStore, selectAll, State, userCan } from "~/store"
import { bus } from "~/utils"
import { operations } from "./operations"
import { IoMagnetOutline } from "solid-icons/io"
import { AiOutlineSetting } from "solid-icons/ai"
import { useRouter, useT } from "~/hooks"
import { isTocVisible, setTocDisabled } from "~/components"
import { BiSolidBookContent } from "solid-icons/bi"

export const Right = () => {
  const t = useT()
  const isFolder = createMemo(() => objStore.state === State.Folder)
  const { isShare } = useRouter()
  return (
    <Menu placement="bottom-end" offset={8}>
      <MenuTrigger
        as={IconButton}
        class="toolbar-toggle"
        aria-label={t("home.toolbar.more")}
        title={t("home.toolbar.more")}
        icon={<TbDots size={22} />}
      />
      <MenuContent class="drive-command-menu">
        <Show
          when={isFolder() && !isShare() && userCan("move") && objStore.write}
        >
          <ToolItem
            as={operations.recursive_move.icon}
            tips="recursive_move"
            onSelect={() => {
              bus.emit("tool", "recursiveMove")
            }}
          />
        </Show>
        <Show
          when={isFolder() && !isShare() && userCan("delete") && objStore.write}
        >
          <ToolItem
            as={operations.remove_empty_directory.icon}
            tips="remove_empty_directory"
            onSelect={() => {
              bus.emit("tool", "removeEmptyDirectory")
            }}
          />
        </Show>
        <Show
          when={isFolder() && !isShare() && userCan("rename") && objStore.write}
        >
          <ToolItem
            as={operations.batch_rename.icon}
            tips="batch_rename"
            onSelect={() => {
              selectAll(true)
              bus.emit("tool", "batchRename")
            }}
          />
        </Show>
        <Show
          when={
            isFolder() &&
            !isShare() &&
            userCan("offline_download") &&
            objStore.write
          }
        >
          <ToolItem
            as={IoMagnetOutline}
            tips="offline_download"
            onSelect={() => {
              bus.emit("tool", "offline_download")
            }}
          />
        </Show>
        <Show when={isTocVisible()}>
          <ToolItem
            as={BiSolidBookContent}
            tips="toggle_markdown_toc"
            onSelect={() => {
              setTocDisabled((disabled) => !disabled)
            }}
          />
        </Show>
        <ToolItem
          as={AiOutlineSetting}
          tips="local_settings"
          onSelect={() => {
            bus.emit("tool", "local_settings")
          }}
        />
      </MenuContent>
    </Menu>
  )
}
