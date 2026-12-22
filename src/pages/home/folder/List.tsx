import { Portal } from "solid-js/web"
import { TbArrowDown, TbArrowUp, TbFolder } from "solid-icons/tb"
import { HStack, VStack, Text } from "@hope-ui/solid"
import { createEffect, createSignal, For, Show, on } from "solid-js"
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
import { defaultListSort, ListSort, nextListSort } from "~/store/list_sort"
import { Col, cols, ListItem } from "./ListItem"
import { ItemCheckbox, useSelectWithMouse } from "./helper"

export const ListTitle = (props: {
  sort: ListSort
  onSort: (sort: ListSort) => void
  disableCheckbox?: boolean
  allowOriginal?: boolean
}) => {
  const t = useT()
  const changeOrder = (col: Col) => {
    props.onSort(nextListSort(props.sort, col.name, !!props.allowOriginal))
  }
  const sortLabel = (col: Col) => (
    <button class="drive-sort" type="button" onClick={() => changeOrder(col)}>
      {col.name === "name" && selectedMsg()
        ? selectedMsg()
        : t(`home.obj.${col.name}`)}
      <Show when={props.sort.orderBy === col.name}>
        {props.sort.reverse ? <TbArrowDown /> : <TbArrowUp />}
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

  const defaultSort = () => defaultListSort(local["global_default_sort"])
  const [sort, setSort] = createSignal(defaultSort())
  createEffect(
    on(
      [pathname, () => local["global_default_sort"]],
      () => {
        setSort(defaultSort())
      },
      { defer: true },
    ),
  )
  createEffect(() => sortObjs(sort()))

  const { registerSelectContainer, captureSelectionClick, captureContentMenu } =
    useSelectWithMouse()
  registerSelectContainer()

  return (
    <VStack
      oncapture:click={captureSelectionClick}
      oncapture:contextmenu={captureContentMenu}
      class="list viselect-container"
      w="$full"
      spacing="$1"
    >
      <Portal mount={props.listHeader}>
        <ListTitle sort={sort()} onSort={setSort} allowOriginal />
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
