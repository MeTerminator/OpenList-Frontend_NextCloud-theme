import axios, { type Canceler } from "axios"
import { createEffect, createMemo, createSignal, on, onCleanup } from "solid-js"
import { createStore } from "solid-js/store"
import { getPagination, local, password, State } from "~/store"
import { keyPressed } from "~/store/key-event"
import { defaultListSort, sortedList, type ListSort } from "~/store/list_sort"
import type { Obj, StoreObj } from "~/types"
import {
  fsGet,
  fsList,
  handleRespWithoutNotify,
  notify,
  standardizePath,
} from "~/utils"
import { dirRevisions, setTabMeta } from "./store"

const knownDirs = new Set<string>(["/"])

export const markKnownPath = (path: string, isDir: boolean) => {
  const normalized = standardizePath(path || "/")
  if (isDir) knownDirs.add(normalized)
  else knownDirs.delete(normalized)
}

export function createWindowTabData(
  getPath: () => string,
  getWindowId: () => string,
  getTabId: () => number,
) {
  const [state, setState] = createStore({
    obj: {} as Obj,
    raw_url: "",
    related: [] as Obj[],
    objs: [] as StoreObj[],
    total: 0,
    readme: "",
    header: "",
    provider: "",
    direct_upload_tools: undefined as string[] | undefined,
    state: State.Initial,
    err: "",
    write: false as boolean | undefined,
    write_content_bypass: false as boolean | undefined,
  })

  const [originalObjs, setOriginalObjs] = createSignal<StoreObj[]>([])
  const [sort, setSort] = createSignal<ListSort>(
    defaultListSort(local["global_default_sort"]),
  )
  const [page, setPage] = createSignal(1)

  const lastChecked = { start: -1, end: -1 }
  let requestVersion = 0
  let cancelObj: Canceler | undefined
  let cancelList: Canceler | undefined
  let disposed = false

  onCleanup(() => {
    disposed = true
    requestVersion++
    cancelObj?.()
    cancelList?.()
  })

  const setObjs = (objs: Obj[]) => {
    lastChecked.start = -1
    lastChecked.end = -1
    const copy = objs.map((o) => ({ ...o, selected: false }))
    setOriginalObjs(copy)
    setState("objs", sortedList(copy, sort()))
    setState("obj", "is_dir", true)
  }

  const appendObjs = (objs: Obj[]) => {
    const next = originalObjs().concat(
      objs.map((o) => ({ ...o, selected: false })),
    )
    setOriginalObjs(next)
    setState("objs", sortedList(next, sort()))
  }

  const applySort = (nextSort: ListSort) => {
    setSort(nextSort)
    lastChecked.start = -1
    lastChecked.end = -1
    setState("objs", sortedList(originalObjs(), nextSort))
  }

  const handleErr = (msg: string, code?: number, retryPass?: boolean) => {
    const message = typeof msg === "string" ? msg : "Request failed"
    if (code === 403) {
      setState("state", State.NeedPassword)
      if (retryPass) notify.error(message)
    } else if (code === undefined || code >= 0) {
      setState("err", message)
    }
  }

  const fetchFolder = async (
    targetPath: string,
    pageIndex = 1,
    append = false,
    force = false,
    retryPass = false,
  ) => {
    const pagination = getPagination()
    const size = pagination.type === "all" ? undefined : pagination.size
    const version = requestVersion
    cancelList?.()
    setState("state", append ? State.FetchingMore : State.FetchingObjs)
    const resp = await fsList(
      targetPath,
      password(),
      pageIndex,
      size,
      force,
      new axios.CancelToken((c) => {
        cancelList = c
      }),
    ).catch((err) => {
      if (axios.isCancel(err)) return undefined
      return { code: -1, message: err?.message || String(err), data: null }
    })
    if (!resp || disposed || version !== requestVersion) return
    handleRespWithoutNotify(
      resp as any,
      (data: any) => {
        setPage(pageIndex)
        if (append) {
          appendObjs(data.content ?? [])
        } else {
          setObjs(data.content ?? [])
          setState("total", data.total ?? 0)
        }
        setState({
          readme: data.readme ?? "",
          header: data.header ?? "",
          write: !!data.write,
          write_content_bypass: !!data.write_content_bypass,
          provider: data.provider ?? "",
          direct_upload_tools: data.direct_upload_tools,
          state: State.Folder,
          err: "",
        })
        markKnownPath(targetPath, true)
        setTabMeta(getWindowId(), getTabId(), {
          writable: !!data.write,
          isDir: true,
        })
      },
      (msg, code) => handleErr(msg, code, retryPass),
    )
  }

  const fetchObj = async (
    targetPath: string,
    pageIndex = 1,
    retryPass = false,
  ) => {
    const version = requestVersion
    cancelObj?.()
    setState("state", State.FetchingObj)
    const resp = await fsGet(
      targetPath,
      password(),
      new axios.CancelToken((c) => {
        cancelObj = c
      }),
    ).catch((err) => {
      if (axios.isCancel(err)) return undefined
      return { code: -1, message: err?.message || String(err), data: null }
    })
    if (!resp || disposed || version !== requestVersion) return
    let folderReq: Promise<void> | undefined
    handleRespWithoutNotify(
      resp as any,
      (data: any) => {
        setState({
          obj: data,
          provider: data.provider ?? "",
          err: "",
        })
        if (data.is_dir) {
          markKnownPath(targetPath, true)
          folderReq = fetchFolder(
            targetPath,
            pageIndex,
            false,
            false,
            retryPass,
          )
        } else {
          markKnownPath(targetPath, false)
          setState({
            readme: data.readme ?? "",
            header: data.header ?? "",
            related: data.related ?? [],
            raw_url: data.raw_url ?? "",
            state: State.File,
            write: false,
          })
          setTabMeta(getWindowId(), getTabId(), {
            writable: false,
            isDir: false,
          })
        }
      },
      (msg, code) => handleErr(msg, code, retryPass),
    )
    await folderReq
  }

  const loadPath = (
    targetPath: string,
    pageIndex = 1,
    force = false,
    retryPass = false,
  ) => {
    const normalized = standardizePath(targetPath || "/")
    requestVersion++
    cancelObj?.()
    cancelList?.()
    setState("err", "")
    if (knownDirs.has(normalized)) {
      return fetchFolder(normalized, pageIndex, false, force, retryPass)
    }
    return fetchObj(normalized, pageIndex, retryPass)
  }

  const refresh = (force = false, retryPass = false) => {
    return loadPath(getPath(), page(), force, retryPass)
  }

  const loadMore = () => {
    return fetchFolder(standardizePath(getPath() || "/"), page() + 1, true)
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    return fetchFolder(standardizePath(getPath() || "/"), nextPage, false)
  }

  const allLoaded = () => {
    const pagination = getPagination()
    if (!pagination.size) return true
    return page() >= Math.ceil(state.total / pagination.size)
  }

  let lastPath = ""
  let lastRev = -1

  createEffect(
    on([getPath, getTabId], ([p]) => {
      const normalized = standardizePath(p || "/")
      if (normalized !== lastPath) {
        setSort(defaultListSort(local["global_default_sort"]))
        setPage(1)
        lastPath = normalized
      }
      lastRev = dirRevisions[normalized] ?? 0
      void loadPath(normalized, 1, false)
    }),
  )

  createEffect(() => {
    const normalized = standardizePath(getPath() || "/")
    const rev = dirRevisions[normalized] ?? 0
    if (rev !== lastRev && normalized === lastPath) {
      lastRev = rev
      void refresh(true)
    }
  })

  const selectAll = (checked: boolean) => {
    lastChecked.start = -1
    lastChecked.end = -1
    setState("objs", {}, { selected: checked })
  }

  const selectIndex = (index: number, checked: boolean, one?: boolean) => {
    if (index < 0 || index >= state.objs.length) return
    if (one) selectAll(false)
    if (keyPressed["Shift"]) {
      if (lastChecked.start < 0) {
        for (
          let i = 0;
          i < Math.max(index + 1, state.objs.length - index);
          ++i
        ) {
          if (state.objs[index - i]?.selected) {
            lastChecked.start = index - i
            lastChecked.end = index - i
            break
          } else if (state.objs[index + i]?.selected) {
            lastChecked.start = index + i
            lastChecked.end = index + i
            break
          }
        }
        if (lastChecked.start < 0) {
          lastChecked.start = index
          lastChecked.end = index
        }
      }
      const countUncheck = Math.abs(lastChecked.end - lastChecked.start)
      const signUncheck = Math.sign(lastChecked.end - lastChecked.start)
      for (let i = 1; i <= countUncheck; ++i) {
        setState("objs", lastChecked.start + signUncheck * i, {
          selected: false,
        })
      }
      const countCheck = Math.abs(index - lastChecked.start)
      const signCheck = Math.sign(index - lastChecked.start)
      for (let i = 0; i <= countCheck; ++i) {
        setState("objs", lastChecked.start + signCheck * i, { selected: true })
      }
      lastChecked.end = index
    } else {
      setState("objs", index, { selected: checked })
      if (checked) {
        lastChecked.start = index
        lastChecked.end = index
      } else {
        lastChecked.start = -1
        lastChecked.end = -1
      }
    }
  }

  const selectedObjs = createMemo(() =>
    state.objs.filter((obj) => obj.selected),
  )
  const haveSelected = createMemo(() => selectedObjs().length > 0)
  const allChecked = createMemo(
    () => state.objs.length > 0 && selectedObjs().length === state.objs.length,
  )
  const isIndeterminate = createMemo(
    () =>
      selectedObjs().length > 0 && selectedObjs().length < state.objs.length,
  )

  return {
    state,
    sort,
    setSort: applySort,
    page,
    loadMore,
    changePage,
    allLoaded,
    refresh,
    selectAll,
    selectIndex,
    selectedObjs,
    haveSelected,
    allChecked,
    isIndeterminate,
  }
}
