import { objStore, selectedObjs, State } from "~/store"
import { pathDir } from "~/utils"
import { useRouter } from "./useRouter"

export const fileActionItems = () =>
  objStore.state === State.File ? [objStore.obj] : selectedObjs()

export function useFileActionTarget() {
  const { pathname } = useRouter()
  const directory = () =>
    objStore.state === State.File ? pathDir(pathname()) || "/" : pathname()
  return { directory, items: fileActionItems }
}
