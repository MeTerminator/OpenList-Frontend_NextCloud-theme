import { Portal } from "solid-js/web"
import { TbArrowDown, TbArrowUp, TbFolder } from "solid-icons/tb"
import { HStack, VStack, Text } from "@hope-ui/solid"
import { batch, createEffect, createSignal, For, Show, onMount } from "solid-js"
import { useT, useRouter } from "~/hooks"
import {
  allChecked,
  checkboxOpen,
  countMsg,
  isIndeterminate,
  local,
  objStore,
  selectAll,
  selectedMsg,
  sortObjs,
} from "~/store"
import { OrderBy } from "~/store"
import { Col, cols, ListItem } from "./ListItem"
import { ItemCheckbox, useSelectWithMouse } from "./helper"

export interface SortState {
  orderBy: string
  reverse: boolean
}

const SORT_KEY_PREFIX = "dir_sort_"

export function saveSortState(dir: string, state: SortState) {
  try {
    localStorage.setItem(`${SORT_KEY_PREFIX}${dir}`, JSON.stringify(state))
  } catch (err) {
    console.warn("failed to save sort config:", err)
  }
}

export function loadSortState(dir: string): SortState | null {
  try {
    const item = localStorage.getItem(`${SORT_KEY_PREFIX}${dir}`)
    if (!item) return null
    return JSON.parse(item) as SortState
  } catch (err) {
    console.warn("failed to read sort config:", err)
    return null
  }
}

export const ListTitle = (props: {
  sortCallback: (orderBy: OrderBy, reverse?: boolean) => void
  disableCheckbox?: boolean
  initialOrder?: OrderBy
  initialReverse?: boolean
}) => {
  const t = useT()
  const { pathname } = useRouter()

  const [orderBy, setOrderBy] = createSignal<OrderBy | undefined>(
    props.initialOrder,
  )
  const [reverse, setReverse] = createSignal(props.initialReverse ?? false)

  createEffect(() => {
    if (props.initialOrder !== undefined) {
      setOrderBy(props.initialOrder)
      setReverse(props.initialReverse ?? false)
    }
  })

  createEffect(() => {
    if (orderBy()) {
      saveSortState(pathname(), { orderBy: orderBy()!, reverse: reverse() })
      props.sortCallback(orderBy()!, reverse())
    }
  })

  const changeOrder = (col: Col) => {
    if (col.name === orderBy()) {
      setReverse(!reverse())
    } else {
      batch(() => {
        setOrderBy(col.name)
        setReverse(false)
      })
    }
  }
  const sortLabel = (col: Col) => (
    <button class="drive-sort" type="button" onClick={() => changeOrder(col)}>
      {col.name === "name" && selectedMsg()
        ? selectedMsg()
        : t(`home.obj.${col.name}`)}
      <Show when={orderBy() === col.name}>
        {reverse() ? <TbArrowDown /> : <TbArrowUp />}
      </Show>
    </button>
  )
  return (
    <HStack class="title" w="$full" p="$2">
      <HStack w={cols[0].w} spacing="$1">
        <Show when={!props.disableCheckbox && checkboxOpen()}>
          <ItemCheckbox
            checked={allChecked()}
            indeterminate={isIndeterminate()}
            onChange={(e: any) => {
              selectAll(e.target.checked as boolean)
            }}
          />
        </Show>
        {sortLabel(cols[0])}
      </HStack>
      <Text w={cols[1].w} textAlign="right">
        {sortLabel(cols[1])}
      </Text>
      <Text
        w={cols[2].w}
        textAlign="right"
        display={{ "@initial": "none", "@md": "inline" }}
      >
        {sortLabel(cols[2])}
      </Text>
    </HStack>
  )
}

const ListLayout = (props: { listHeader: HTMLElement }) => {
  const t = useT()
  const { pathname } = useRouter()

  const [initialOrder, setInitialOrder] = createSignal<OrderBy>()
  const [initialReverse, setInitialReverse] = createSignal(false)

  const { registerSelectContainer, captureSelectionClick, captureContentMenu } =
    useSelectWithMouse()
  registerSelectContainer()

  onMount(() => {
    const saved = loadSortState(pathname())
    if (saved) {
      setInitialOrder(saved.orderBy as OrderBy)
      setInitialReverse(saved.reverse)
      sortObjs(saved.orderBy as OrderBy, saved.reverse)
    }
  })

  return (
    <VStack
      oncapture:click={captureSelectionClick}
      oncapture:contextmenu={captureContentMenu}
      class="list viselect-container"
      w="$full"
      spacing="$1"
    >
      <Portal mount={props.listHeader}>
        <ListTitle
          sortCallback={sortObjs}
          initialOrder={initialOrder()}
          initialReverse={initialReverse()}
        />
      </Portal>
      <For each={objStore.objs}>
        {(obj, i) => {
          return <ListItem obj={obj} index={i()} />
        }}
      </For>
      <Show when={objStore.total === 0 && objStore.objs.length === 0}>
        <div class="drive-empty">
          <TbFolder />
          <p>{t("home.workspace.empty")}</p>
        </div>
      </Show>
      <Show when={local["show_count_msg"] === "visible"}>
        <Text size="sm" color="$neutral11">
          {countMsg()}
        </Text>
      </Show>
    </VStack>
  )
}

export default ListLayout
