import { workspaceScroller } from "~/utils/workspaceScroll"
import { createSignal, onCleanup } from "solid-js"
import { TbArrowUp } from "solid-icons/tb"
import { useT } from "~/hooks"

export const useScrollListener = (
  callback: (e?: Event) => void,
  options?: { immediate?: boolean },
) => {
  if (options?.immediate) callback()
  const handleScroll = (event: Event) => {
    if (event.target === workspaceScroller() || event.target === document)
      callback(event)
  }
  document.addEventListener("scroll", handleScroll, {
    passive: true,
    capture: true,
  })
  onCleanup(() => document.removeEventListener("scroll", handleScroll, true))
}

export const BackTop = () => {
  const t = useT()
  const [visible, setVisible] = createSignal(false)
  useScrollListener(() => setVisible(workspaceScroller().scrollTop > 100), {
    immediate: true,
  })

  return (
    <button
      type="button"
      class="back-top"
      classList={{ visible: visible() }}
      disabled={!visible()}
      aria-label={t("home.workspace.back_top")}
      title={t("home.workspace.back_top")}
      onClick={() =>
        workspaceScroller().scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        })
      }
    >
      <TbArrowUp size={18} />
    </button>
  )
}
