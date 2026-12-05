import { For } from "solid-js"
import { TbList, TbLayoutGrid, TbPhoto } from "solid-icons/tb"
import { useT } from "~/hooks"
import { layout, setLayout } from "~/store"

const views = [
  { key: "list", icon: TbList },
  { key: "grid", icon: TbLayoutGrid },
  { key: "image", icon: TbPhoto },
] as const

export const Layout = () => {
  const t = useT()
  return (
    <fieldset
      class="drive-views"
      aria-label={t("home.local_settings.global_default_layout")}
    >
      <For each={views}>
        {(view) => (
          <label title={t(`home.layouts.${view.key}`)}>
            <input
              type="radio"
              name="drive-view"
              checked={layout() === view.key}
              aria-label={t(`home.layouts.${view.key}`)}
              onChange={() => setLayout(view.key)}
            />
            <span>
              <view.icon size={19} />
            </span>
          </label>
        )}
      </For>
    </fieldset>
  )
}
