import {
  Box,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbProps,
  BreadcrumbSeparator,
} from "@hope-ui/solid"
import { Link, useLocation } from "@solidjs/router"
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onMount,
  Show,
} from "solid-js"
import { folderTabEvents, usePath, useRouter, useT } from "~/hooks"
import { TbArrowRight, TbHome, TbShare } from "solid-icons/tb"
import { local, objStore, State } from "~/store"
import { encodePath, hoverColor, joinBase } from "~/utils"

export const Nav = () => {
  const { pathname, isShare, to } = useRouter()
  const paths = createMemo(() => {
    if (!isShare()) {
      return ["", ...pathname().split("/").filter(Boolean)]
    } else {
      const p = pathname().split("/").filter(Boolean)
      return [`@s/${p[1] ?? ""}`, ...p.slice(2)]
    }
  })
  const t = useT()
  const { setPathAs } = usePath()

  const location = useLocation()
  const [editing, setEditing] = createSignal(false)
  createEffect(
    on(
      () => [pathname(), location.search, location.state],
      () => {
        setEditing(false)
      },
    ),
  )

  const stickyProps = createMemo<BreadcrumbProps>(() => {
    switch (local["position_of_header_navbar"]) {
      case "only_navbar_sticky":
        return { position: "sticky", zIndex: "$sticky", top: 0 }
      case "sticky":
        return { position: "sticky", zIndex: "$sticky", top: 60 }
      default:
        return {}
    }
  })

  const PathEditor = () => {
    let input!: HTMLInputElement
    const root = isShare() ? pathname().split("/").slice(0, 3).join("/") : ""
    onMount(() => {
      input.focus()
      input.select()
    })
    const submit = (event: SubmitEvent) => {
      event.preventDefault()
      const parts: string[] = []
      for (const part of input.value.split("/")) {
        if (part === "..") parts.pop()
        else if (part && part !== ".") parts.push(part)
      }
      const target = root + (parts.length ? "/" + parts.join("/") : "") || "/"
      setEditing(false)
      if (target !== pathname()) to(encodePath(target))
    }
    return (
      <Box
        as="form"
        {...stickyProps}
        class="nav path-editor"
        w="$full"
        onSubmit={submit}
        onFocusOut={(event: FocusEvent) => {
          if (
            !(event.currentTarget as HTMLElement).contains(
              event.relatedTarget as Node | null,
            )
          )
            setEditing(false)
        }}
        onKeyDown={(event: KeyboardEvent) => {
          event.stopPropagation()
          if (!event.isComposing && event.key === "Escape") {
            event.preventDefault()
            setEditing(false)
          }
        }}
      >
        <input
          ref={input}
          value={pathname().slice(root.length) || "/"}
          aria-label={t("metas.path")}
          autocomplete="off"
          spellcheck={false}
          required
          enterkeyhint="go"
        />
        <button
          type="submit"
          aria-label={t("global.confirm")}
          onMouseDown={(e) => e.preventDefault()}
        >
          <TbArrowRight />
        </button>
      </Box>
    )
  }
  const Breadcrumbs = () => (
    <Breadcrumb
      {...stickyProps}
      background="$background"
      class="nav"
      w="$full"
      onDblClick={(event: MouseEvent) => {
        if (
          (event.target as Element).closest("a.nav-link") ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        setEditing(true)
      }}
    >
      <For each={paths()}>
        {(name, i) => {
          const isLast = createMemo(() => i() === paths().length - 1)
          const path = () =>
            paths()
              .slice(0, i() + 1)
              .join("/")
          const target = () => (isShare() ? "/" + path() : path() || "/")
          let text = () => name
          if (!isShare() && text() === "") {
            text = () => t("manage.sidemenu.home")
          } else if (isShare() && i() === 0) {
            text = () => t("manage.sidemenu.shares")
          }
          return (
            <BreadcrumbItem class="nav-item">
              <BreadcrumbLink
                class="nav-link"
                data-move-path={path() || "/"}
                {...folderTabEvents(() => {
                  if (isLast() && objStore.state !== State.Folder) return
                  return target()
                })}
                css={{
                  wordBreak: "break-all",
                }}
                color="unset"
                _hover={{ backgroundColor: hoverColor(), color: "unset" }}
                _active={{ transform: "scale(.95)", transition: "0.1s" }}
                cursor="pointer"
                p="$1"
                rounded="$lg"
                currentPage={isLast()}
                as={isLast() ? undefined : Link}
                href={joinBase(encodePath(path()))}
                onClick={() => {
                  if (!isLast()) setPathAs(target())
                }}
              >
                <Show when={i() === 0}>
                  {isShare() ? (
                    <TbShare aria-hidden="true" />
                  ) : (
                    <TbHome aria-hidden="true" />
                  )}{" "}
                </Show>
                {text()}
              </BreadcrumbLink>
              <Show when={!isLast()}>
                <BreadcrumbSeparator class="nav-separator" />
              </Show>
            </BreadcrumbItem>
          )
        }}
      </For>
    </Breadcrumb>
  )
  return (
    <Show when={editing()} fallback={<Breadcrumbs />}>
      <PathEditor />
    </Show>
  )
}
