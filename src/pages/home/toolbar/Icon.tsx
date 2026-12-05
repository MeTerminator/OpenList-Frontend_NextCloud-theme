import { Button, ButtonProps, MenuItem } from "@hope-ui/solid"
import { IconTypes } from "solid-icons"
import { splitProps } from "solid-js"
import { Dynamic } from "solid-js/web"
import { useT } from "~/hooks"
import { operations } from "./operations"

export const CenterIcon = (
  props: Omit<ButtonProps, "aria-label" | "icon"> & { name: string },
) => {
  const [local, rest] = splitProps(props, ["name"])
  const t = useT()
  const label = () =>
    t(
      local.name === "move"
        ? "home.workspace.cut"
        : `home.toolbar.${local.name}`,
    )
  return (
    <Button
      {...rest}
      type="button"
      class={`toolbar-${local.name}`}
      variant="ghost"
      colorScheme={local.name === "delete" ? "danger" : "neutral"}
      aria-label={label()}
    >
      <Dynamic component={operations[local.name].icon} size={20} />
      <span class="action-caption" aria-hidden="true">
        <span>{label()}</span>
      </span>
    </Button>
  )
}

export const ToolItem = (props: {
  as: IconTypes
  tips: string
  onSelect: () => void
}) => {
  const t = useT()
  return (
    <MenuItem icon={<props.as size={19} />} onSelect={props.onSelect}>
      {t(`home.toolbar.${props.tips}`)}
    </MenuItem>
  )
}
