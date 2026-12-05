import type { IconTypes } from "solid-icons"
import { createUniqueId, For } from "solid-js"

export function ViewSelector<T extends string>(props: {
  label: string
  value: T
  options: readonly { value: T; label: string; icon: IconTypes }[]
  onChange: (value: T) => void
}) {
  const name = createUniqueId()
  return (
    <fieldset class="drive-views" aria-label={props.label}>
      <For each={props.options}>
        {(option) => (
          <label title={option.label}>
            <input
              type="radio"
              name={name}
              checked={props.value === option.value}
              aria-label={option.label}
              onChange={() => props.onChange(option.value)}
            />
            <span aria-hidden="true">
              <option.icon size={19} />
            </span>
          </label>
        )}
      </For>
    </fieldset>
  )
}
