import { Checkbox, hope } from "@hope-ui/solid"
import { createEffect, onCleanup } from "solid-js"
import { useContextMenu } from "solid-contextmenu"
import SelectionArea from "@viselect/vanilla"
import {
  checkboxOpen,
  toggleCheckbox,
  haveSelected,
  local,
  objStore,
  oneChecked,
  selectAll,
  selectedObjs,
  selectIndex,
  userCan,
  State,
} from "~/store"
import { isMobile } from "~/utils/compatibility"
import { StoreObj } from "~/types"

export const canDragItem = (obj: StoreObj) =>
  !isMobile &&
  !!obj.selected &&
  objStore.state === State.Folder &&
  !!objStore.write &&
  userCan("move")

let selectedCache: StoreObj[] | null = null

export function useSelectWithMouse() {
  const isMouseSupported = () => !isMobile && checkboxOpen()
  const openWithDoubleClick = () =>
    isMouseSupported() && local["open_item_on_checkbox"] === "dblclick"
  const toggleWithClick = () =>
    isMouseSupported() &&
    local["open_item_on_checkbox"] === "disable_while_checked" &&
    haveSelected()

  const saveSelectionCache = () => {
    selectedCache = selectedObjs()
  }

  const restoreSelectionCache = () => {
    if (selectedCache === null) return false
    for (let i = 0; i < objStore.objs.length; ++i) {
      selectIndex(i, selectedCache.indexOf(objStore.objs[i]) >= 0)
    }
    return true
  }

  const clearSelectionCache = () => {
    selectedCache = null
  }

  const registerSelectContainer = () => {
    createEffect(() => {
      if (isMobile) {
        const area = document.querySelector(".viselect-container")
        area?.addEventListener("mousedown", saveSelectionCache)
        onCleanup(() =>
          area?.removeEventListener("mousedown", saveSelectionCache),
        )
        return
      }
      const selection = new SelectionArea({
        features: { singleTap: { allow: checkboxOpen() }, touch: false },
        behaviour: { startThreshold: { x: 4, y: 4 } },
        selectionAreaClass: "viselect-selection-area",
        startAreas: [".viselect-container"],
        boundaries: [".viselect-container"],
        selectables: [".viselect-item"],
      })
      selection.on("beforestart", ({ event }) => {
        if ((event as MouseEvent)?.button === 1) return false
        if ((event?.target as Element)?.closest("button, input, label"))
          return false
        saveSelectionCache()
        // Let native drag start without replacing the current selection.
        const mouse = event as MouseEvent
        if (
          (mouse?.target as Element)?.closest(
            '.viselect-item[draggable="true"]',
          ) &&
          !mouse.ctrlKey &&
          !mouse.metaKey &&
          !mouse.shiftKey
        )
          return false
        selection.clearSelection(true, true)
        selection.select(".viselect-item.selected", true)
      })
      selection.on("start", ({ event }) => {
        const ev = event as MouseEvent
        if (ev.type === "mousemove") {
          clearSelectionCache()
        }
        if (!ev.shiftKey && !ev.ctrlKey && !ev.metaKey) {
          selectAll(false)
          selection.clearSelection(true)
        }
      })
      selection.on(
        "move",
        ({
          store: {
            changed: { added, removed },
          },
        }) => {
          for (const el of added) {
            selectIndex(Number(el.getAttribute("data-index")), true)
          }
          for (const el of removed) {
            selectIndex(Number(el.getAttribute("data-index")), false)
          }
        },
      )
      selection.on("stop", () => {
        if (!checkboxOpen() && haveSelected()) toggleCheckbox()
      })
      onCleanup(() => selection.destroy())
    })
  }

  const { show } = useContextMenu({ id: 1 })

  const captureSelectionClick = (event: MouseEvent) => {
    if (
      checkboxOpen() ||
      !(event.ctrlKey || event.metaKey) ||
      event.button !== 0
    )
      return
    const target = event.target as Element
    if (target.closest("button, label, input")) return
    const item = target.closest<HTMLElement>(".viselect-item[data-index]")
    if (!item) return
    event.preventDefault()
    event.stopPropagation()
    selectIndex(Number(item.dataset.index), true, true)
    toggleCheckbox()
    return true
  }

  const captureContentMenu = (e: MouseEvent) => {
    // macOS sends contextmenu for Control + primary click.
    if (e.ctrlKey && e.button === 0) {
      if (!captureSelectionClick(e)) {
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }
    e.preventDefault()

    if (haveSelected() && !oneChecked()) {
      const $target = e.target as Element
      const $selectedItem = $target.closest(".viselect-item")
      const index = Number($selectedItem?.getAttribute("data-index"))

      const isClickOnContainer = Number.isNaN(index)
      const isClickOnSelectedItems = () => !!objStore.objs[index].selected
      if (isClickOnContainer || !isClickOnSelectedItems()) return

      e.stopPropagation()
      show(e, { props: objStore.obj })
    }
  }

  return {
    isMouseSupported,
    openWithDoubleClick,
    toggleWithClick,
    restoreSelectionCache,
    registerSelectContainer,
    captureSelectionClick,
    captureContentMenu,
  }
}

export const ItemCheckbox = hope(Checkbox, {
  baseStyle: {
    // expand the range of click
    _before: {
      content: "",
      pos: "absolute",
      top: -10,
      right: -2,
      bottom: -10,
      left: -10,
    },
  },
})
