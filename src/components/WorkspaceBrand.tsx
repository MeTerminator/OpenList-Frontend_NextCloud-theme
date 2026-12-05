import { useColorModeValue } from "@hope-ui/solid"
import { Show, createSignal } from "solid-js"
import { TbCloud } from "solid-icons/tb"
import { getSetting } from "~/store"
import { LinkWithBase } from "./LinkWithBase"

export const WorkspaceBrand = (props: { href: string }) => {
  const logos = getSetting("logo").split("\n")
  const logo = useColorModeValue(logos[0], logos[logos.length - 1])
  const [failed, setFailed] = createSignal<string>()
  return (
    <LinkWithBase class="cloud-brand" encode href={props.href}>
      <Show when={logo() && failed() !== logo()} fallback={<TbCloud />}>
        <img src={logo()} alt="" onError={() => setFailed(logo())} />
      </Show>
      <span>{getSetting("site_title") || "OpenList"}</span>
    </LinkWithBase>
  )
}
