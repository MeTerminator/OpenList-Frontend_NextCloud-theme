import { createStore } from "solid-js/store"
import { assetPath, ext, recordToArray, strToRegExp } from "~/utils"
import { setBackendKind } from "~/utils/backend"

const [settings, setSettingsStore] = createStore<Record<string, string>>({})

const LEGACY_LOGO_MAP: Record<string, string> = {
  "https://res.oplist.org/logo/logo.svg": "static/logo/logo.svg",
  "https://cdn.oplist.org/gh/OpenListTeam/Logo@main/logo.svg":
    "static/logo/logo.svg",
  "https://res.oplist.org/logo/logo.png": "static/logo/logo.png",
  "https://res.oplist.org/logo/512x512.png": "static/logo/512x512.png",
}

const normalizeSettingValue = (key: string, value: string): string => {
  if (key === "logo" || key === "favicon" || key === "audio_cover") {
    return value
      .split("\n")
      .map((line) => {
        const trimmed = line.trim()
        const local = LEGACY_LOGO_MAP[trimmed]
        return local ? assetPath(local) : line
      })
      .join("\n")
  }
  if (
    key === "iframe_previews" &&
    value.includes("https://res.oplist.org/epub.js/viewer.html")
  ) {
    return value.replaceAll(
      "https://res.oplist.org/epub.js/viewer.html",
      assetPath("static/epub.js/viewer.html"),
    )
  }
  return value
}

export const setSettings = (items: Record<string, string>) => {
  Object.keys(items).forEach((key) => {
    setSettingsStore(key, normalizeSettingValue(key, items[key]))
  })
  // Detect backend kind (Go backend never returns the "backend" field)
  setBackendKind(settings["backend"])
  const version = settings["version"] || "Unknown"
  console.log(
    `%c OpenList %c ${version} %c https://github.com/OpenListTeam/OpenList`,
    "color: #fff; background: #5f5f5f",
    "color: #fff; background: #70c6be",
    "",
  )
}

export const getSetting = (key: string) => settings[key] ?? ""
export const getSettingBool = (key: string) => {
  const value = getSetting(key)
  return value === "true" || value === "1"
}
export const getSettingNumber = (key: string, defaultV?: number) => {
  const value = getSetting(key)
  if (value) {
    return Number(value)
  }
  return defaultV ?? 0
}
export const getMainColor = (): string => {
  if (window.OPENLIST_CONFIG.main_color) {
    return window.OPENLIST_CONFIG.main_color
  }
  return getSetting("main_color") || "#1890ff"
}

export const getBackgroundImage = (dark: boolean): string => {
  const raw = getSetting("background_image")
  if (!raw) return ""
  const lines = raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
  if (!lines.length) return ""
  return dark ? lines[lines.length - 1] : lines[0]
}

/**
 * like this:
{
  "ppt,pptx":{
    "example1":"https://example1.com/ppt?url=$url",
    "example2":"https://example2.com/ppt?url=$url"
  }
}
 */

type Previews = Record<string, Record<string, string>>
let previewsRecord: Record<string, Previews> = {}
type PreviewsType = "external_previews" | "iframe_previews"

const getPreviews = (type: PreviewsType): Previews => {
  if (!previewsRecord[type]) {
    try {
      previewsRecord[type] = JSON.parse(getSetting(type))
    } catch (e) {
      console.error(`failed parse ${type}, use default`, e)
      previewsRecord[type] = {}
    }
  }
  return previewsRecord[type]
}

const getPreviewsByName = (name: string, type: PreviewsType) => {
  const extension = ext(name).toLowerCase()
  const res: { key: string; value: string }[] = []
  for (const key in getPreviews(type)) {
    if (key.startsWith("/")) {
      const reg = strToRegExp(key)
      if (reg.test(extension)) {
        res.push(...recordToArray(getPreviews(type)[key]))
      }
    } else if (key.split(",").includes(extension)) {
      res.push(...recordToArray(getPreviews(type)[key]))
    }
  }
  return res
}

export const getExternalPreviews = (name: string) =>
  getPreviewsByName(name, "external_previews")
export const getIframePreviews = (name: string) =>
  getPreviewsByName(name, "iframe_previews")

export const getPagination = (): {
  size: number
  type: "all" | "pagination" | "load_more" | "auto_load_more"
} => {
  return {
    type: (getSetting("pagination_type") || "all") as any,
    size: getSettingNumber("default_page_size", 30),
  }
}

let hideFiles: RegExp[]

export const getHideFiles = () => {
  if (!hideFiles) {
    hideFiles = getSetting("hide_files")
      .split(/\n/g)
      .filter((item) => !!item.trim())
      .map((item) => {
        item = item.trim()
        let str = item.replace(/^\/(.*)\/([a-z]*)$/, "$1")
        let args = item.replace(/^\/(.*)\/([a-z]*)$/, "$2")
        return new RegExp(str, args)
      })
  }
  return hideFiles
}
