let archiveExtensions: string[] = []

export const setArchiveExtensions = (extensions: string[]) => {
  archiveExtensions = extensions.map((ext) => ext.toLowerCase())
}

export const isArchive = (name: string): boolean => {
  // Match the backend's canonical first RAR volume, including .part001.rar.
  name = name.toLowerCase().replace(/\.part0+1\.rar$/, ".part1.rar")
  return archiveExtensions.some((v) => name.endsWith(v))
}
