import { Menu, MenuContent, MenuItem, MenuTrigger } from "@hope-ui/solid"
import {
  createSignal,
  For,
  Index,
  JSX,
  onCleanup,
  onMount,
  Show,
} from "solid-js"
import { useT } from "~/hooks"

export function CompactPath(props: {
  parts: string[]
  select: (index: number) => void
  render?: (index: number) => JSX.Element
}) {
  const t = useT()
  let container!: HTMLDivElement
  let full!: HTMLDivElement
  const [overflow, setOverflow] = createSignal(false)
  const last = () => props.parts.length - 1

  // Keep measuring the complete path while the shorter version is visible.
  onMount(() => {
    const observer = new ResizeObserver(() => {
      setOverflow(full.scrollWidth > container.clientWidth)
    })
    observer.observe(container)
    observer.observe(full)
    onCleanup(() => observer.disconnect())
  })

  const part = (index: number) =>
    props.render ? (
      props.render(index)
    ) : (
      <button
        type="button"
        disabled={index === last()}
        title={props.parts[index]}
        onClick={() => props.select(index)}
      >
        {props.parts[index]}
      </button>
    )

  return (
    <div class="compact-path" ref={container}>
      <div ref={full} class="path-row" classList={{ measuring: overflow() }}>
        <Index each={props.parts}>
          {(_, i) => (
            <>
              <Show when={i > 0}>
                <span aria-hidden="true">/</span>
              </Show>
              {part(i)}
            </>
          )}
        </Index>
      </div>
      <Show when={overflow()}>
        <div class="path-row shortened">
          <Show when={last() > 0}>
            {part(0)}
            <span aria-hidden="true">/</span>
          </Show>
          <Show when={last() > 1}>
            <Menu placement="bottom-start">
              <MenuTrigger class="path-more" aria-label={t("metas.path")}>
                ...
              </MenuTrigger>
              <MenuContent class="path-options">
                <For each={props.parts.slice(1, -1)}>
                  {(name, i) => (
                    <MenuItem onSelect={() => props.select(i() + 1)}>
                      {name}
                    </MenuItem>
                  )}
                </For>
              </MenuContent>
            </Menu>
            <span aria-hidden="true">/</span>
          </Show>
          <For each={[last()]}>{part}</For>
        </div>
      </Show>
    </div>
  )
}
