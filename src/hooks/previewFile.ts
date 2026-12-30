import { createContext, mergeProps, useContext } from "solid-js"
import { objStore } from "~/store"
import { ArchiveObj } from "~/types"

export const ArchivePreviewFile = createContext<{
  obj: ArchiveObj
  raw_url: string
}>()

export const DesktopPreviewFile = createContext<typeof objStore>()

const archivePreviewDefaults = {
  objs: [],
  related: [],
  write: false,
  write_content_bypass: false,
}

export function usePreviewFile() {
  const entry = useContext(ArchivePreviewFile)
  const desktop = useContext(DesktopPreviewFile)
  const base = desktop ?? objStore
  return entry ? mergeProps(base, archivePreviewDefaults, entry) : base
}
