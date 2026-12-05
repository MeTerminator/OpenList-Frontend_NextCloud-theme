import { createContext, mergeProps, useContext } from "solid-js"
import { objStore } from "~/store"
import { ArchiveObj } from "~/types"

export const ArchivePreviewFile = createContext<{
  obj: ArchiveObj
  raw_url: string
}>()

const archivePreviewDefaults = {
  objs: [],
  related: [],
  write: false,
  write_content_bypass: false,
}

export function usePreviewFile() {
  const entry = useContext(ArchivePreviewFile)
  return entry ? mergeProps(objStore, archivePreviewDefaults, entry) : objStore
}
