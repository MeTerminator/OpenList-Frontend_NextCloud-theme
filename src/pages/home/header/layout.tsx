import { ViewSelector } from "~/components/ViewSelector"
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
    <ViewSelector
      label={t("home.local_settings.global_default_layout")}
      value={layout()}
      options={views.map(({ key, icon }) => ({
        value: key,
        label: t(`home.layouts.${key}`),
        icon,
      }))}
      onChange={setLayout}
    />
  )
}
