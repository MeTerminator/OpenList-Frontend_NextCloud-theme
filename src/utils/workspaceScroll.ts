export const workspaceScroller = () =>
  document.getElementById("file-workspace-panel") ??
  document.scrollingElement ??
  document.documentElement

// Folder history always belongs to the outer panel. Preview controls follow
// the active viewer, including files opened inside an archive.
export const contentScroller = () =>
  document.querySelector<HTMLElement>(".archive-file > .preview-scroll") ??
  document.querySelector<HTMLElement>(".archive-body") ??
  document.querySelector<HTMLElement>(".file-viewer > .preview-scroll") ??
  workspaceScroller()
