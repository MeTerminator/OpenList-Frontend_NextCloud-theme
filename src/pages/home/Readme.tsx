import { Box, useColorModeValue } from "@hope-ui/solid"
import { createMemo, Show, createResource, on } from "solid-js"
import { Markdown, MaybeLoading } from "~/components"
import { useFileTabs, useLink, useRouter } from "~/hooks"
import { getSettingBool, objStore, State } from "~/store"
import { base_path, fetchText } from "~/utils"

export function Readme(props: {
  files: string[]
  fromMeta: keyof typeof objStore
}) {
  const cardBg = useColorModeValue("white", "$neutral3")
  const { proxyLink } = useLink()
  const { isShare } = useRouter()
  const { openPath } = useFileTabs()
  const openLink = (event: MouseEvent) => {
    if (
      isShare() ||
      readme() !== objStore[props.fromMeta] ||
      event.defaultPrevented ||
      (event.button !== 0 && event.button !== 1) ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const link =
      event.target instanceof Element &&
      event.target.closest<HTMLAnchorElement>("a[href]")
    if (
      !link ||
      link.hasAttribute("download") ||
      (link.target && link.target !== "_self")
    )
      return
    const href = link.getAttribute("href")!
    if (!/^\/(?![\/\\])/.test(href) || /[?#]/.test(href)) return
    let path: string
    try {
      path = decodeURIComponent(href)
    } catch {
      return
    }
    if (base_path && (path === base_path || path.startsWith(base_path + "/"))) {
      path = path.slice(base_path.length) || "/"
    }
    // Keep direct downloads, API endpoints and non-file routes native.
    if (/^\/(?:@|(?:api|d|p|dav|static)(?:\/|$))/.test(path)) return
    if (openPath(path, event.button === 1 ? "new" : "current"))
      event.preventDefault()
  }
  const readme = createMemo(
    on(
      () => objStore.state,
      () => {
        if (
          ![State.FetchingMore, State.Folder, State.File].includes(
            objStore.state,
          )
        ) {
          return ""
        }
        if ([State.FetchingMore, State.Folder].includes(objStore.state)) {
          const obj = objStore.objs.find((item) =>
            props.files.find(
              (file) => file.toLowerCase() === item.name.toLowerCase(),
            ),
          )
          if (obj) {
            return proxyLink(obj, true)
          }
        }
        if (
          objStore[props.fromMeta] &&
          typeof objStore[props.fromMeta] === "string"
        ) {
          return objStore[props.fromMeta] as string
        }
        return ""
      },
    ),
  )
  const fetchContent = async (readme: string) => {
    let res = {
      content: readme as string | ArrayBuffer,
    }
    if (/^https?:\/\//g.test(readme)) {
      res = await fetchText(readme)
    }
    return res
  }
  const [content] = createResource(readme, fetchContent)
  return (
    <Show when={getSettingBool("readme_autorender") && readme()}>
      <Box
        onClick={openLink}
        on:auxclick={openLink}
        w="$full"
        rounded="$xl"
        p="$4"
        bgColor={cardBg()}
        shadow="$lg"
      >
        <MaybeLoading loading={content.loading}>
          <Markdown
            children={content()?.content}
            readme
            toc={props.fromMeta === "readme"}
          />
        </MaybeLoading>
      </Box>
    </Show>
  )
}
