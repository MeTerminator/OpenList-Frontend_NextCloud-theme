import { batch, createSignal, onCleanup } from "solid-js"
import { useT, useUtil } from "~/hooks"
import { password } from "~/store"
import type { Obj } from "~/types"
import { bus, fsList, pathJoin } from "~/utils"

const pageSize = 50

function directoryState() {
  const [items, setItems] = createSignal<Obj[]>([])
  const [visible, setVisible] = createSignal(pageSize)
  const [expanded, setExpanded] = createSignal(false)
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal("")
  const [total, setTotal] = createSignal(0)
  return {
    items,
    visible,
    setVisible,
    setItems,
    expanded,
    setExpanded,
    loading,
    setLoading,
    error,
    setError,
    total,
    setTotal,
    page: 0,
    pending: undefined as Promise<boolean> | undefined,
  }
}

export function createFileTree(options?: {
  container?: () => HTMLElement | undefined
  root?: string
}) {
  const t = useT()
  const { isHidePath } = useUtil()
  const directories = new Map<string, ReturnType<typeof directoryState>>()
  const [selected, setSelected] = createSignal("")
  let revision = 0
  const cancel = () => {
    revision++
  }
  const get = (path: string) => {
    let dir = directories.get(path)
    if (!dir) {
      dir = directoryState()
      directories.set(path, dir)
    }
    return dir
  }

  function load(path: string, reset = false): Promise<boolean> {
    const dir = get(path)
    if (dir.pending && !reset) return dir.pending
    const page = reset ? 1 : dir.page + 1
    dir.setLoading(true)
    dir.setError("")
    const request = fsList(path, password(), page, pageSize)
      .then((resp) => {
        if (dir.pending !== request) return false
        if (resp.code !== 200) throw new Error(resp.message)
        const children = resp.data.content || []
        dir.page = page
        dir.setVisible(page * pageSize)
        dir.setItems((prev) => (page === 1 ? children : [...prev, ...children]))
        dir.setTotal(children.length ? resp.data.total : 0)
        return true
      })
      .catch((error) => {
        if (dir.pending === request)
          dir.setError(error.message || t("home.workspace.retry"))
        return false
      })
      .finally(() => {
        if (dir.pending === request) {
          dir.pending = undefined
          dir.setLoading(false)
        }
      })
    dir.pending = request
    return request
  }

  function more(path: string) {
    const dir = get(path)
    if (dir.visible() < dir.items().length) dir.setVisible((n) => n + pageSize)
    else void load(path)
  }

  function toggle(path: string, open = !get(path).expanded()) {
    cancel()
    const dir = get(path)
    dir.setExpanded(open)
    if (open && !dir.page) void load(path)
  }

  function refresh(paths: string[]) {
    cancel()
    for (const path of paths) {
      const dir = directories.get(path)
      if (!dir) continue
      if (dir.expanded()) void load(path, true)
      else {
        dir.pending = undefined
        dir.page = 0
        dir.setLoading(false)
      }
    }
  }
  bus.on("tree-refresh", refresh)
  onCleanup(() => {
    cancel()
    bus.off("tree-refresh", refresh)
  })

  async function reveal(target: string, cachedOnly: boolean, listing?: Obj[]) {
    const id = ++revision
    const chain = ["/"]
    const revealThrough = new Map<string, number>()
    let path = "/"
    for (const name of target.split("/").filter(Boolean)) {
      const child = pathJoin(path, name)
      if (isHidePath(child)) return
      const parent = get(path)
      const contains = () =>
        parent.items().some((o) => o.is_dir && o.name === name)
      if (!parent.page || !contains()) {
        if (cachedOnly) return
        // A previously complete listing can be stale after a move or mkdir.
        if (!parent.page || parent.items().length >= parent.total()) {
          if (!(await load(path, !!parent.page)) || id !== revision) return
        }
        while (!contains() && parent.items().length < parent.total()) {
          if (!(await load(path)) || id !== revision) return
        }
        if (!contains()) return
      }
      const index = parent.items().findIndex((o) => o.name === name)
      if (index >= parent.visible()) revealThrough.set(path, index + 1)
      chain.push(child)
      path = child
    }
    const dir = get(path)
    if (!dir.page && !listing) {
      if (cachedOnly || !(await load(path)) || id !== revision) return
    }
    // Commit together so a cache miss cannot partially expand the sidebar.
    batch(() => {
      if (listing && !dir.pending && !dir.page) {
        dir.page = 1
        dir.setItems(listing)
        dir.setTotal(listing.length)
        dir.setError("")
      }
      for (const [key, count] of revealThrough) get(key).setVisible(count)
      setSelected(target)
      for (const key of chain) get(key).setExpanded(true)
    })
    requestAnimationFrame(() => {
      if (id !== revision) return
      const row = (
        options?.container?.() ?? document
      ).querySelector<HTMLElement>(".file-tree .tree-row.current")
      row?.scrollIntoView({ block: "nearest", inline: "nearest" })
    })
  }
  const [version, setVersion] = createSignal(1)
  function reset() {
    directories.clear()
    setSelected("")
    toggle(options?.root ?? "/", true)
    setVersion((value) => value + 1)
  }
  return { get, load, more, toggle, reveal, cancel, reset, version, selected }
}
