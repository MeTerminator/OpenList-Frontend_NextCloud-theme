import { useFetch, useT, useRouter, useManageTitle } from "~/hooks"
import {
  Flag,
  Group,
  SettingItem,
  Type,
  PResp,
  PEmptyResp,
  EmptyResp,
  Resp,
} from "~/types"
import {
  r,
  notify,
  getTarget,
  handleResp,
  handleRespWithoutAuthAndNotify,
} from "~/utils"
import { createStore, reconcile } from "solid-js/store"
import { Button, HStack, VStack } from "@hope-ui/solid"
import { createMemo, createSignal, For, Show } from "solid-js"
import { Item } from "./SettingItem"
import { ResponsiveGrid } from "../common/ResponsiveGrid"
import { setSettings as renewSettings } from "~/store"

export interface CommonSettingsProps {
  group: Group
  /** 只渲染指定的设置项（不传则渲染整个分组），用于把媒体库设置拆成多个页面 */
  keys?: string[]
  /** 根据其它设置项的当前值决定某一项是否只读 */
  readOnlyKey?: (key: string, all: SettingItem[]) => boolean
}
const CommonSettings = (props: CommonSettingsProps) => {
  const t = useT()
  const { pathname } = useRouter()
  const pageTitle = () => `manage.sidemenu.${pathname().split("/").pop()}`
  useManageTitle(pageTitle())
  const [settingsLoading, getSettings] = useFetch((): PResp<SettingItem[]> =>
    r.get(`/admin/setting/list?group=${props.group}`),
  )
  const ensureStyleSettings = (items: SettingItem[]): SettingItem[] => {
    if (props.group !== Group.STYLE) return items
    const existing = items.find((item) => item.key === "background_image")
    const rest = items.filter((item) => item.key !== "background_image")
    const colorIdx = rest.findIndex((item) => item.key === "main_color")
    const bgIndex =
      existing?.index && existing.index > 0
        ? existing.index
        : colorIdx >= 0 && rest[colorIdx].index !== undefined
          ? rest[colorIdx].index!
          : 999
    const bgItem: SettingItem = {
      key: "background_image",
      value: existing?.value ?? "",
      type: Type.String,
      help: "background_image",
      group: Group.STYLE,
      flag: Flag.PUBLIC,
      index: bgIndex,
    }
    if (colorIdx >= 0) rest.splice(colorIdx + 1, 0, bgItem)
    else rest.push(bgItem)
    return rest
  }
  const [settings, setSettings] = createStore<SettingItem[]>([])
  const refresh = async () => {
    const resp = await getSettings()
    handleResp<SettingItem[]>(resp, (data) =>
      setSettings(reconcile(ensureStyleSettings(data), { key: "key" })),
    )
  }
  refresh()
  const [saveLoading, saveSettings] = useFetch((): PEmptyResp => {
    const items = getTarget(settings) as SettingItem[]
    const mainColor = items.find((i) => i.key === "main_color")
    const payload = items.map((item) =>
      item.key === "background_image"
        ? {
            ...item,
            group: Group.STYLE,
            flag: Flag.PUBLIC,
            help: "background_image",
            index:
              item.index && item.index > 0
                ? item.index
                : (mainColor?.index ?? 999),
          }
        : item,
    )
    return r.post("/admin/setting/save", payload)
  })
  const [defaultLoading, defaultSettings] = useFetch((): PResp<SettingItem[]> =>
    r.post(`/admin/setting/default?group=${props.group}`),
  )
  const [loading, setLoading] = createSignal(false)
  const visible = createMemo(() => {
    if (!props.keys?.length) return settings
    // 按调用方给定的顺序输出，保证设置项可以自由排序
    const map = new Map(settings.map((item) => [item.key, item]))
    return props.keys
      .map((key) => map.get(key))
      .filter((item): item is SettingItem => !!item)
  })
  return (
    <VStack w="$full" alignItems="start" spacing="$2">
      <Show when={pathname().startsWith("/@manage/settings/") && !props.keys}>
        <h1 class="manage-page-title">{t(pageTitle())}</h1>
      </Show>
      <ResponsiveGrid>
        <For each={visible()}>
          {(item) => (
            <Item
              {...item}
              readOnly={props.readOnlyKey?.(item.key, settings) === true}
              onChange={(val) => {
                setSettings((i) => item.key === i.key, "value", val)
              }}
              onDelete={async () => {
                setLoading(true)
                const resp: EmptyResp = await r.post(
                  `/admin/setting/delete?key=${item.key}`,
                )
                setLoading(false)
                handleResp(resp, () => {
                  notify.success(t("global.delete_success"))
                  refresh()
                })
              }}
            />
          )}
        </For>
      </ResponsiveGrid>
      <HStack spacing="$2">
        <Button
          onClick={refresh}
          loading={settingsLoading() || loading() || defaultLoading()}
        >
          {t("global.refresh")}
        </Button>
        <Button
          variant="solid"
          colorScheme="info"
          loading={saveLoading()}
          onClick={async () => {
            const resp = await saveSettings()
            handleResp(resp, async () => {
              notify.success(t("global.save_success"))
              handleRespWithoutAuthAndNotify(
                (await r.get("/public/settings")) as Resp<
                  Record<string, string>
                >,
                renewSettings,
              )
            })
          }}
        >
          {t("global.save")}
        </Button>
        <Button
          colorScheme="warning"
          loading={settingsLoading() || loading() || defaultLoading()}
          onClick={async () => {
            const resp = await defaultSettings()
            handleResp(resp, (data) => {
              notify.info(t("manage.load_default_setting_success"))
              setSettings(reconcile(ensureStyleSettings(data), { key: "key" }))
            })
          }}
        >
          {t("manage.load_default_setting")}
        </Button>
      </HStack>
    </VStack>
  )
}

export default CommonSettings
