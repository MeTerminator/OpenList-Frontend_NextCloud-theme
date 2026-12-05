import { isTocVisible, setTocDisabled } from "~/components"
import { TbList, TbChevronRight, TbDots, TbSettings } from "solid-icons/tb"
import { useFileActionTarget } from "~/hooks/useFileActionTarget"
import { Menu, Item, Submenu, useContextMenu } from "solid-contextmenu"
import { useCopyLink, useDownload, useLink, useRouter, useT } from "~/hooks"
import "solid-contextmenu/dist/style.css"
import {
  HStack,
  Icon,
  Text,
  useColorMode,
  Image,
  IconButton,
} from "@hope-ui/solid"
import { operations } from "../toolbar/operations"
import { createMemo, createResource, For, Show } from "solid-js"
import {
  encodePath,
  fsList,
  bus,
  convertURL,
  notify,
  pathJoin,
  torrentParse,
} from "~/utils"
import { ObjType, UserMethods } from "~/types"
import { getSettingBool, password, me, objStore, State, userCan } from "~/store"
import { players } from "../previews/video_box"
import { getPreviews } from "../previews"
import { BsPlayCircleFill } from "solid-icons/bs"
import { isArchive } from "~/store/archive"
import axios from "axios"

const ItemContent = (props: { name: string }) => {
  const t = useT()
  const label = () =>
    t(
      props.name === "move"
        ? "home.workspace.cut"
        : props.name === "open_tab"
          ? "home.workspace.open_tab"
          : `home.toolbar.${props.name}`,
    ).replace(/\s*(?:\.{3}|…)+\s*$/u, "")
  return (
    <HStack spacing="$2">
      <Icon
        as={operations[props.name].icon}
        boxSize="$5"
        color={operations[props.name].color}
      />
      <Text>{label()}</Text>
    </HStack>
  )
}

export function PreviewActions() {
  const t = useT()
  const { show } = useContextMenu({ id: 1 })
  return (
    <IconButton
      class="toolbar-toggle"
      aria-label={t("home.toolbar.more")}
      title={t("home.toolbar.more")}
      aria-haspopup="menu"
      icon={<TbDots size={22} />}
      onClick={(event: MouseEvent) => {
        const rect = (
          event.currentTarget as HTMLElement
        ).getBoundingClientRect()
        queueMicrotask(() => {
          show(
            new MouseEvent("click", {
              clientX: rect.right,
              clientY: rect.bottom,
            }),
            { props: objStore.obj },
          )
        })
      }}
    />
  )
}

export const ContextMenu = () => {
  const { directory, items: selectedObjs } = useFileActionTarget()
  const haveSelected = () => selectedObjs().length > 0
  const oneChecked = () => selectedObjs().length === 1
  const writable = () =>
    objStore.state === State.File
      ? permissions()?.path === directory() && !!permissions()?.write
      : objStore.write
  const t = useT()
  const { colorMode } = useColorMode()
  const { copySelectedRawLink, copySelectedPreviewPage } = useCopyLink()
  const { batchDownloadSelected, sendToAria2, playlistDownloadSelected } =
    useDownload()
  const canPackageDownload = () => {
    return UserMethods.is_admin(me()) || getSettingBool("package_download")
  }
  const { rawLink } = useLink()
  const { isShare, pathname, pushHref, to } = useRouter()
  const [permissions] = createResource(
    () => objStore.state === State.File && !isShare() && directory(),
    async (path) => {
      const response = await fsList(path, password(), 1, 1)
      return { path, write: response.code === 200 && response.data.write }
    },
  )
  const openWithPreviews = createMemo(() => {
    const objs = selectedObjs()
    if (objs.length !== 1) return []
    const obj = objs[0]
    if (obj.is_dir) return []
    return getPreviews({ ...obj, provider: objStore.provider })
    // .filter((p) => p.key !== "download")
  })
  return (
    <Menu
      id={1}
      animation="scale"
      theme={colorMode() !== "dark" ? "light" : "dark"}
      style="z-index: var(--hope-zIndices-popover)"
    >
      <Item
        hidden={() => selectedObjs().length !== 1 || !selectedObjs()[0].is_dir}
        onClick={() => {
          const folder = selectedObjs()[0]
          if (folder?.is_dir)
            bus.emit("open-file-tab", {
              path: pathJoin(pathname(), folder.name),
            })
        }}
      >
        <ItemContent name="open_tab" />
      </Item>
      <Show when={openWithPreviews().length > 0}>
        <Submenu
          arrow={<TbChevronRight aria-hidden="true" size={16} />}
          label={<ItemContent name="open_with" />}
        >
          <For each={openWithPreviews()}>
            {(preview) => (
              <Item
                onClick={({ props }) => {
                  to(
                    `${objStore.state === State.File ? encodePath(pathname()) : pushHref(props.name)}?preview=${preview.key}`,
                  )
                }}
              >
                {preview.name}
              </Item>
            )}
          </For>
        </Submenu>
      </Show>
      <For each={["rename", "move", "copy", "delete"] as const}>
        {(name) => (
          <Item
            hidden={!userCan(name) || !writable() || isShare()}
            onClick={() => {
              bus.emit("tool", name)
            }}
          >
            <ItemContent name={name} />
          </Item>
        )}
      </For>
      <Item
        hidden={!userCan("share") || isShare()}
        onClick={() => {
          bus.emit("tool", "share")
        }}
      >
        <ItemContent name="share" />
      </Item>
      <Item
        // 目录也可以生成种子：后端会递归展开目录下的所有文件
        hidden={() => isShare() || !haveSelected()}
        onClick={() => {
          const objs = selectedObjs()
          bus.emit("generate_transfer_seed", {
            paths: objs.map((obj) => pathJoin(directory(), obj.name)),
            hasDir: objs.some((obj) => obj.is_dir),
          })
        }}
      >
        <ItemContent name="generate_transfer_seed" />
      </Item>
      <Item
        hidden={() => {
          return (
            isShare() ||
            !userCan("decompress") ||
            !writable() ||
            selectedObjs().some((o) => o.is_dir) ||
            selectedObjs().some((o) => !isArchive(o.name))
          )
        }}
        onClick={() => {
          bus.emit("tool", "decompress")
        }}
      >
        <ItemContent name="decompress" />
      </Item>
      <Item
        hidden={() => {
          return (
            isShare() ||
            !userCan("offline_download") ||
            !writable() ||
            !oneChecked() ||
            selectedObjs().some((o) => o.is_dir) ||
            !selectedObjs().every((o) =>
              o.name.toLowerCase().endsWith(".torrent"),
            )
          )
        }}
        onClick={async () => {
          const obj = selectedObjs()[0]
          if (!obj) return
          try {
            // 获取 torrent 文件的下载链接并下载内容
            const link = rawLink(obj, false)
            const resp = await axios.get(link, { responseType: "arraybuffer" })
            const buffer = resp.data as ArrayBuffer
            const bytes = new Uint8Array(buffer)
            let binary = ""
            for (let i = 0; i < bytes.byteLength; i++) {
              binary += String.fromCharCode(bytes[i])
            }
            const base64Data = btoa(binary)

            // 调用解析 API
            const parseResp = await torrentParse(base64Data)
            if (parseResp.code === 200) {
              bus.emit("torrent_parsed", {
                torrentData: base64Data,
                info: parseResp.data,
              })
            } else {
              notify.error(parseResp.message || "解析 torrent 失败")
            }
          } catch (err) {
            notify.error(`解析 torrent 失败: ${err}`)
          }
        }}
      >
        <ItemContent name="offline_download_torrent" />
      </Item>
      <Show when={oneChecked()}>
        <Item
          onClick={({ props }) => {
            if (props.is_dir) {
              copySelectedPreviewPage()
            } else {
              copySelectedRawLink(true)
            }
          }}
        >
          <ItemContent name="copy_link" />
        </Item>
        <Item
          onClick={({ props }) => {
            if (props.is_dir) {
              if (!canPackageDownload()) {
                notify.warning(t("home.toolbar.package_download_disabled"))
                return
              }
              bus.emit("tool", "package_download")
            } else {
              batchDownloadSelected()
            }
          }}
        >
          <ItemContent name="download" />
        </Item>
        <Submenu
          arrow={<TbChevronRight aria-hidden="true" size={16} />}
          hidden={({ props }) => {
            return props.type !== ObjType.VIDEO
          }}
          label={
            <HStack spacing="$2">
              <Icon
                as={BsPlayCircleFill}
                boxSize="$7"
                p="$0_5"
                color="$info9"
              />
              <Text>{t("home.preview.play_with")}</Text>
            </HStack>
          }
        >
          <For each={players}>
            {(player) => (
              <Item
                onClick={({ props }) => {
                  const href = convertURL(player.scheme, {
                    raw_url: "",
                    name: props.name,
                    d_url: rawLink(props, true),
                  })
                  window.open(href, "_self")
                }}
              >
                <HStack spacing="$2">
                  <Image
                    m="0 auto"
                    boxSize="$7"
                    src={`${window.__dynamic_base__}/images/${player.icon}.webp`}
                  />
                  <Text>{player.name}</Text>
                </HStack>
              </Item>
            )}
          </For>
        </Submenu>
      </Show>
      <Show when={!oneChecked() && haveSelected()}>
        <Submenu
          arrow={<TbChevronRight aria-hidden="true" size={16} />}
          label={<ItemContent name="copy_link" />}
        >
          <Item onClick={copySelectedPreviewPage}>
            {t("home.toolbar.preview_page")}
          </Item>
          <Item onClick={() => copySelectedRawLink()}>
            {t("home.toolbar.down_link")}
          </Item>
          <Item onClick={() => copySelectedRawLink(true)}>
            {t("home.toolbar.encode_down_link")}
          </Item>
        </Submenu>
        <Submenu
          arrow={<TbChevronRight aria-hidden="true" size={16} />}
          label={<ItemContent name="download" />}
        >
          <Item onClick={batchDownloadSelected}>
            {t("home.toolbar.batch_download")}
          </Item>
          <Show
            when={
              UserMethods.is_admin(me()) || getSettingBool("package_download")
            }
          >
            <Item onClick={() => bus.emit("tool", "package_download")}>
              {t("home.toolbar.package_download")}
            </Item>
            <Item onClick={playlistDownloadSelected}>
              {t("home.toolbar.playlist_download")}
            </Item>
          </Show>
          <Item onClick={sendToAria2}>{t("home.toolbar.send_aria2")}</Item>
        </Submenu>
      </Show>
      <Show when={objStore.state === State.File && isTocVisible()}>
        <Item onClick={() => setTocDisabled((v) => !v)}>
          <HStack spacing="$2">
            <TbList />
            {t("home.toolbar.toggle_markdown_toc")}
          </HStack>
        </Item>
      </Show>
      <Show when={objStore.state === State.File}>
        <Item onClick={() => bus.emit("tool", "local_settings")}>
          <HStack spacing="$2">
            <TbSettings />
            {t("home.toolbar.local_settings")}
          </HStack>
        </Item>
      </Show>
    </Menu>
  )
}
