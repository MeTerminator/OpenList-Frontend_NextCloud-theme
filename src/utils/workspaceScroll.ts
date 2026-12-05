export const workspaceScroller = () =>
  document.getElementById("file-workspace-panel") ??
  document.scrollingElement ??
  document.documentElement
