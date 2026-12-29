import { Icon, useColorMode } from "@hope-ui/solid"
import { FiMonitor, FiMoon, FiSun } from "solid-icons/fi"
import { createEffect, createSignal, onCleanup } from "solid-js"
import { currentLang } from "~/app/i18n"

const storageKey = "hope-ui-color-mode"
const saved = localStorage.getItem(storageKey)
const next = { system: "light", light: "dark", dark: "system" } as const
type Preference = keyof typeof next
const [preference, setPreference] = createSignal<Preference>(
  saved === "light" || saved === "dark" ? saved : "system",
)

// Keep following the OS even on routes where the switch isn't mounted.
export function useSystemTheme() {
  const { setColorMode } = useColorMode()
  createEffect(() => {
    const mode = preference()
    if (mode !== "system") {
      setColorMode(mode)
      return
    }
    const query = window.matchMedia("(prefers-color-scheme: dark)")
    const sync = () => {
      setColorMode(query.matches ? "dark" : "light")
      // Hope persists the resolved color. An absent override restores its
      // initialColorMode: "system" behavior on the next page load.
      localStorage.removeItem(storageKey)
    }
    sync()
    query.addEventListener("change", sync)
    onCleanup(() => query.removeEventListener("change", sync))
  })
}

const icons = { system: FiMonitor, light: FiSun, dark: FiMoon }
export function SwitchColorMode(props: { compact?: boolean }) {
  const label = () => {
    const mode = preference()
    const chinese = currentLang().startsWith("zh")
    const names = chinese
      ? { system: "自动（跟随系统）", light: "浅色", dark: "深色" }
      : { system: "Auto (system)", light: "Light", dark: "Dark" }
    return chinese
      ? `${names[mode]}，点击切换到${names[next[mode]]}`
      : `${names[mode]} · Switch to ${names[next[mode]]}`
  }
  return (
    <button
      type="button"
      aria-label={label()}
      title={label()}
      data-theme-mode={preference()}
      onClick={() => setPreference(next[preference()])}
      style={{
        display: "grid",
        "place-items": "center",
        width: props.compact ? "24px" : "32px",
        height: props.compact ? "24px" : "32px",
        background: "transparent",
        color: "inherit",
        cursor: "pointer",
      }}
    >
      <Icon as={icons[preference()]} boxSize={props.compact ? "$4" : "$7"} />
    </button>
  )
}
