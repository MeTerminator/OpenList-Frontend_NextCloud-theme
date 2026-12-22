import type { StoreObj } from "~/types"

export type OrderBy = "name" | "size" | "modified"
export type ListSort = { orderBy?: OrderBy; reverse: boolean }

export const defaultListSort = (mode: string): ListSort => ({
  orderBy: mode === "original" ? undefined : "name",
  reverse: mode === "desc",
})

export const nextListSort = (
  current: ListSort,
  column: OrderBy,
  allowOriginal = true,
): ListSort => {
  if (current.orderBy !== column) return { orderBy: column, reverse: false }
  if (allowOriginal && column === "name" && current.reverse)
    return defaultListSort("original")
  return { orderBy: column, reverse: !current.reverse }
}

const names = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
})

export function sortedList(items: StoreObj[], { orderBy, reverse }: ListSort) {
  if (!orderBy) return items
  const direction = reverse ? -1 : 1
  return [...items].sort((a, b) => {
    if (orderBy === "name") {
      if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1
      return direction * names.compare(a.name, b.name)
    }
    return (
      direction *
      (orderBy === "size"
        ? a.size - b.size
        : Date.parse(a.modified) - Date.parse(b.modified))
    )
  })
}
