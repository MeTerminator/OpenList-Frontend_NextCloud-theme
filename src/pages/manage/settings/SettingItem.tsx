import {
  Center,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Icon,
  Input,
  Select,
  SelectContent,
  SelectIcon,
  SelectListbox,
  SelectOption,
  SelectOptionIndicator,
  SelectOptionText,
  SelectPlaceholder,
  SelectTrigger,
  SelectValue,
  Switch as HopeSwitch,
  Textarea,
} from "@hope-ui/solid"
import { For, Match, Show, Switch } from "solid-js"
import { useT } from "~/hooks"
import { Flag, SettingItem, Type } from "~/types"
import { TiDelete } from "solid-icons/ti"

export type ItemProps = SettingItem & {
  onChange?: (value: string) => void
  onDelete?: () => void
  hideLabel?: boolean
  w?: string
  /** 由父组件控制的只读状态（例如依赖其它设置项时） */
  readOnly?: boolean
}

const Item = (props: ItemProps) => {
  const t = useT()
  return (
    <FormControl
      class="manage-field"
      classList={{
        "manage-field-switch": props.type === Type.Bool && !props.hideLabel,
      }}
      w={props.w ?? "100%"}
      display="flex"
      flexDirection="column"
    >
      <Show when={!props.hideLabel}>
        <FormLabel for={props.key} display="flex" alignItems="center">
          {t(`settings.${props.key}`)}
          <Show when={props.flag === Flag.DEPRECATED}>
            <Icon
              ml="$2"
              as={TiDelete}
              boxSize="$5"
              color="$danger9"
              verticalAlign="middle"
              cursor="pointer"
              onClick={() => {
                props.onDelete?.()
              }}
            />
          </Show>
        </FormLabel>
      </Show>
      <Switch fallback={<Center>{t("settings_other.unknown_type")}</Center>}>
        <Match when={[Type.String, Type.Number].includes(props.type)}>
          <Show
            when={props.key === "main_color"}
            fallback={
              <Input
                type={props.type === Type.Number ? "number" : ""}
                id={props.key}
                value={props.value}
                onInput={(e) => props.onChange?.(e.currentTarget.value)}
                readOnly={props.readOnly || props.flag === Flag.READONLY}
              />
            }
          >
            <HStack spacing="$2">
              <input
                type="color"
                aria-label={t(`settings.${props.key}`)}
                value={
                  /^#[0-9a-fA-F]{6}$/.test(props.value)
                    ? props.value
                    : "#1890ff"
                }
                disabled={props.readOnly || props.flag === Flag.READONLY}
                onInput={(e) => props.onChange?.(e.currentTarget.value)}
                style={{
                  width: "40px",
                  height: "38px",
                  "border-radius": "8px",
                  cursor: "pointer",
                  border: "1px solid var(--hope-colors-neutral7)",
                  background: "transparent",
                  padding: "2px",
                  flex: "none",
                }}
              />
              <Input
                flex="1"
                id={props.key}
                value={props.value}
                onInput={(e) => props.onChange?.(e.currentTarget.value)}
                readOnly={props.readOnly || props.flag === Flag.READONLY}
              />
            </HStack>
          </Show>
        </Match>
        <Match when={props.type === Type.Bool}>
          <HopeSwitch
            id={props.key}
            checked={props.value === "true"}
            onChange={(e: { currentTarget: HTMLInputElement }) =>
              props.onChange?.(e.currentTarget?.checked ? "true" : "false")
            }
            readOnly={props.readOnly || props.flag === Flag.READONLY}
          />
        </Match>
        <Match when={props.type === Type.Text}>
          <Textarea
            id={props.key}
            value={props.value}
            onChange={(e) => props.onChange?.(e.currentTarget.value)}
            readOnly={props.readOnly || props.flag === Flag.READONLY}
          />
        </Match>
        <Match when={props.type === Type.Select}>
          <Select
            id={props.key}
            value={props.value}
            onChange={(e) => props.onChange?.(e)}
            readOnly={props.readOnly || props.flag === Flag.READONLY}
          >
            <SelectTrigger>
              <SelectPlaceholder>{t("global.choose")}</SelectPlaceholder>
              <SelectValue />
              <SelectIcon />
            </SelectTrigger>
            <SelectContent>
              <SelectListbox>
                <For each={props.options?.split(",")}>
                  {(item) => (
                    <SelectOption value={item}>
                      <SelectOptionText>
                        {t(`settings.${props.key}s.${item}`)}
                      </SelectOptionText>
                      <SelectOptionIndicator />
                    </SelectOption>
                  )}
                </For>
              </SelectListbox>
            </SelectContent>
          </Select>
        </Match>
      </Switch>
      <FormHelperText>
        {props.help ? t(`settings.${props.key}-tips`) : ""}
      </FormHelperText>
    </FormControl>
  )
}

export { Item }
