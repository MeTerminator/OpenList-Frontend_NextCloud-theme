import { CompactPath } from "./CompactPath"
import { Box, BreadcrumbProps } from "@hope-ui/solid"
import { Link, useLocation } from "@solidjs/router"
import {
  createEffect,
  createMemo,
  createSignal,
  on,
  onMount,
  Show,
} from "solid-js"
import { folderTabEvents, usePath, useRouter, useT } from "~/hooks"
import { TbArrowRight, TbHome, TbShare } from "solid-icons/tb"
import { local, objStore, State } from "~/store"
import { encodePath, joinBase } from "~/utils"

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
  const target = (index: number) => {
    const path = paths()
      .slice(0, index + 1)
      .join("/")
    return isShare() ? "/" + path : path || "/"
  }
  const labels = createMemo(() => [
    t(isShare() ? "manage.sidemenu.shares" : "manage.sidemenu.home"),
    ...paths().slice(1),
  ])
  const Breadcrumbs = () => (
    <Box
      as="nav"
      {...stickyProps}
      background="$background"
      class="nav"
      w="$full"
      onDblClick={(event: MouseEvent) => {
        if (
          (event.target as Element).closest("a, button") ||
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
      <CompactPath
        parts={labels()}
        select={(index) => {
          setPathAs(target(index))
          to(encodePath(target(index)))
        }}
        render={(index) => {
          const current = () => index === paths().length - 1
          return (
            <Box
              class="nav-link"
              title={labels()[index]}
              data-move-path={target(index)}
              {...folderTabEvents(() => {
                if (current() && objStore.state !== State.Folder) return
                return target(index)
              })}
              aria-current={current() ? "page" : undefined}
              as={current() ? undefined : Link}
              href={joinBase(encodePath(target(index)))}
              onClick={() => {
                if (!current()) setPathAs(target(index))
              }}
            >
              <Show when={index === 0}>
                {isShare() ? (
                  <TbShare aria-hidden="true" />
                ) : (
                  <TbHome aria-hidden="true" />
                )}
              </Show>
              {labels()[index]}
            </Box>
          )
        }}
      />
    </Box>
  )
  return (
    <Show when={editing()} fallback={<Breadcrumbs />}>
      <PathEditor />
    </Show>
  )
}
