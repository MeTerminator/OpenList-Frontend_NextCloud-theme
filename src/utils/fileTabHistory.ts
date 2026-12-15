import { pathIntegration } from "@solidjs/router"

let currentTab: number | undefined

export function setHistoryTab(id?: number) {
  currentTab = id
}

// Solid Router links, pagination and programmatic navigation all commit here.
// Explicit tab switches carry their destination ID in the navigation state.
export function fileTabIntegration() {
  const source = pathIntegration()
  const commit = source.signal[1]
  source.signal[1] = (next) => {
    if (
      currentTab !== undefined &&
      (next.state == null || typeof next.state === "object")
    ) {
      commit({ ...next, state: { fileTab: currentTab, ...next.state } })
    } else {
      commit(next)
    }
  }
  return source
}
