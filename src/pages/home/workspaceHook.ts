// Supplied by OpenList's customize_body. The native clipboard retains control
// of selection, permissions, confirmation and all filesystem requests.
export type StorageActions = {
  links: { label: string; path: string; active: boolean }[]
  target: string
  copyLabel: (count: number) => string
  policy?: "merge" | "skip" | "overwrite" | "default"
}
declare global {
  interface Window {
    openListWorkspace?: {
      website?: { name: string; href: string }
      clipboard?: (directory: string) => StorageActions | undefined
    }
  }
}
export const workspaceHook = () => window.openListWorkspace
