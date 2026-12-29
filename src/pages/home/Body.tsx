import Upload from "./uploads/Upload"
import { Show } from "solid-js"
import {
  TbArrowLeft,
  TbFolderPlus,
  TbFilePlus,
  TbRefresh,
  TbCheckbox,
  TbUpload,
} from "solid-icons/tb"
import { usePath, useRouter, useT } from "~/hooks"
import { checkboxOpen, toggleCheckbox, objStore, State, userCan } from "~/store"
import { FileGlyph } from "./folder/FileGlyph"
import { bus, encodePath, pathDir, getFileSize } from "~/utils"
import { Layout } from "./header/layout"
import { PreviewActions, ContextMenu } from "./folder/context-menu"
import { Right } from "./toolbar/Right"
import { Nav } from "./Nav"
import { Obj } from "./Obj"
import { Readme } from "./Readme"
import { FileClipboard } from "./FileClipboard"

export const Body = () => {
  let listHeader!: HTMLDivElement
  const t = useT()
  const { pathname, isShare, to } = useRouter()
  const { refresh } = usePath()
  const title = () => {
    const parts = pathname().split("/").filter(Boolean)
    return (
      (isShare() ? parts.slice(2) : parts).pop() ||
      t(isShare() ? "manage.sidemenu.shares" : "home.workspace.all_files")
    )
  }
  const writable = () =>
    !isShare() &&
    objStore.write &&
    (userCan("write_content") || objStore.write_content_bypass)
  return (
    <main
      class="body drive-content"
      classList={{ "drive-preview": objStore.state === State.File }}
    >
      <Show when={objStore.state !== State.File}>
        <Nav />
      </Show>
      <div class="drive-tools">
        <Show when={objStore.state === State.File}>
          <Nav />
        </Show>
        <div class="drive-location">
          <Show when={objStore.state === State.File}>
            <FileGlyph obj={objStore.obj} size={26} />
          </Show>
          <div>
            <h1 title={title()}>
              {objStore.state === State.File
                ? objStore.obj.name || title()
                : title()}
            </h1>
            <Show when={objStore.state === State.File}>
              <small>{getFileSize(objStore.obj.size)}</small>
            </Show>
          </div>
        </div>
        <div class="drive-actions">
          <Show
            when={
              objStore.state === State.File &&
              (!isShare() || pathname().split("/").filter(Boolean).length > 2)
            }
          >
            <button
              class="drive-action back-folder"
              aria-label={t("home.workspace.back_folder")}
              title={t("home.workspace.back_folder")}
              onClick={() => to(encodePath(pathDir(pathname()) || "/"))}
            >
              <TbArrowLeft />
              <span>{t("home.workspace.back_folder")}</span>
            </button>
          </Show>
          <Show when={objStore.state === State.Folder}>
            <Show when={writable()}>
              <button
                class="drive-action primary"
                onClick={() => bus.emit("tool", "upload")}
              >
                <TbUpload />
                {t("home.toolbar.upload")}
              </button>
              <button
                class="drive-action"
                onClick={() => bus.emit("tool", "new_file")}
              >
                <TbFilePlus />
                {t("home.toolbar.new_file")}
              </button>
              <button
                class="drive-action"
                onClick={() => bus.emit("tool", "mkdir")}
              >
                <TbFolderPlus />
                {t("home.toolbar.mkdir")}
              </button>
            </Show>
            <button
              class="drive-action icon-only"
              title={t("home.toolbar.refresh")}
              aria-label={t("home.toolbar.refresh")}
              onClick={() => {
                bus.emit("tree-refresh", [pathname()])
                void refresh(undefined, true)
              }}
            >
              <TbRefresh />
            </button>
            <button
              class="drive-action icon-only"
              title={t("home.toolbar.toggle_checkbox")}
              aria-label={t("home.toolbar.toggle_checkbox")}
              aria-pressed={checkboxOpen()}
              onClick={toggleCheckbox}
            >
              <TbCheckbox />
            </button>
            <Layout />
          </Show>
          <Show when={objStore.state === State.File} fallback={<Right />}>
            <PreviewActions />
          </Show>
        </div>
      </div>
      <Show when={!isShare()}>
        <FileClipboard />
      </Show>
      <div class="list drive-list-header" ref={listHeader} />
      <div id="file-workspace-panel">
        <Readme files={["header.md", "top.md", "index.md"]} fromMeta="header" />
        <Obj listHeader={listHeader} />
        <ContextMenu />
        <Readme
          files={["readme.md", "footer.md", "bottom.md"]}
          fromMeta="readme"
        />
      </div>
      <Upload enabled={objStore.state === State.Folder && writable()} />
    </main>
  )
}
