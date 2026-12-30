import { HStack, VStack } from "@hope-ui/solid"
import { ErrorBoundary, Show, Suspense, createMemo } from "solid-js"
import { Dynamic } from "solid-js/web"
import { Error, FullLoading, SelectWrapper } from "~/components"
import {
  RouterOverrideContext,
  type RouterValue,
  useRouter,
} from "~/hooks/useRouter"
import { DesktopPreviewFile } from "~/hooks/previewFile"
import type { objStore } from "~/store"
import { encodePath, pathDir, pathJoin, trimBase } from "~/utils"
import { OpenWith } from "../file/open-with"
import { getPreviews } from "../previews"
import { Download } from "../previews/download"

export function DesktopFilePreview(props: {
  state: typeof objStore
  path: string
  previewKey?: string
  onPreviewKeyChange: (key: string) => void
  onNavigate: (path: string, preview?: string) => void
  onReplace: (path: string) => void
  onBack: () => void
}) {
  const realRouter = useRouter()

  const searchParamsProxy = new Proxy({} as Record<string, string>, {
    get(_target, prop) {
      if (prop === "preview") return props.previewKey ?? ""
      return ""
    },
  })

  const routerOverride: RouterValue = {
    pathname: () => props.path,
    isShare: () => false,
    search: props.previewKey
      ? `?preview=${encodeURIComponent(props.previewKey)}`
      : "",
    searchParams: searchParamsProxy,
    params: {},
    setSearchParams: (params) => {
      const next = (params as Record<string, unknown>)?.preview
      if (typeof next === "string") {
        props.onPreviewKeyChange(next)
      }
    },
    to: (targetPath) => {
      const decoded = trimBase(decodeURIComponent(targetPath.split("?")[0]))
      if (decoded.startsWith("/@")) {
        realRouter.to(targetPath)
        return
      }
      const queryPart = targetPath.includes("?") ? targetPath.split("?")[1] : ""
      const qs = new URLSearchParams(queryPart)
      props.onNavigate(decoded || "/", qs.get("preview") ?? undefined)
    },
    replace: (target) => {
      const next = pathJoin(pathDir(props.path) || "/", target)
      props.onReplace(next)
    },
    pushHref: (target) => {
      return encodePath(pathJoin(props.path, target))
    },
    back: () => props.onBack(),
    forward: () => {},
  }

  const PreviewInner = () => {
    const previews = createMemo(() =>
      getPreviews({ ...props.state.obj, provider: props.state.provider }),
    )
    const cur = createMemo(() => {
      const list = previews()
      if (!list.length) return undefined
      if (props.previewKey) {
        const found = list.find((item) => item.key === props.previewKey)
        if (found) return found
      }
      return list[0]
    })

    return (
      <Show when={previews().length > 1} fallback={<Download openWith />}>
        <VStack class="file-viewer desktop-file-viewer" w="$full" spacing="$2">
          <HStack w="$full" spacing="$2" flexShrink={0}>
            <SelectWrapper
              alwaysShowBorder
              value={cur()?.key || ""}
              onChange={(key) => props.onPreviewKeyChange(key)}
              options={previews().map((item) => ({
                value: item.key,
                label: item.name,
              }))}
            />
            <OpenWith />
          </HStack>
          <div class="preview-scroll">
            <ErrorBoundary fallback={(err) => <Error msg={String(err)} />}>
              <Suspense fallback={<FullLoading />}>
                <Dynamic component={cur()?.component} />
              </Suspense>
            </ErrorBoundary>
          </div>
        </VStack>
      </Show>
    )
  }

  return (
    <RouterOverrideContext.Provider value={routerOverride}>
      <DesktopPreviewFile.Provider value={props.state}>
        <div class="desktop-preview-shell">
          <PreviewInner />
        </div>
      </DesktopPreviewFile.Provider>
    </RouterOverrideContext.Provider>
  )
}
