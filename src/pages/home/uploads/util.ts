import { UploadFileProps } from "./types"
import type { WorkerMessage } from "./hash-worker"
import HashWorker from "./hash-worker?worker&inline"

export const traverseFileTree = async (entry: FileSystemEntry) => {
  const files: File[] = []
  const visit = async (node: FileSystemEntry, path: string): Promise<void> => {
    if (node.isFile) {
      const file = await new Promise<File>((resolve, reject) =>
        (node as FileSystemFileEntry).file(resolve, reject),
      )
      Object.defineProperty(file, "webkitRelativePath", {
        value: path + file.name,
      })
      files.push(file)
    } else if (node.isDirectory) {
      const reader = (node as FileSystemDirectoryEntry).createReader()
      // Chromium returns at most 100 entries per call.
      while (true) {
        const children = await new Promise<FileSystemEntry[]>(
          (resolve, reject) => reader.readEntries(resolve, reject),
        )
        if (!children.length) break
        for (const child of children) await visit(child, path + node.name + "/")
      }
    }
  }
  await visit(entry, "")
  return files
}

export const File2Upload = (file: File): UploadFileProps => {
  return {
    name: file.name,
    path: file.webkitRelativePath || file.name,
    size: file.size,
    progress: 0,
    speed: 0,
    status: "pending",
  }
}

export const calculateHash = async (
  file: File,
  onProgress?: (progress: number) => void,
  md5Only = false,
) => {
  return new Promise<{ md5: string; sha1: string; sha256: string }>(
    (resolve, reject) => {
      const worker = new HashWorker()

      const terminate = (fn: () => void) => {
        worker.terminate()
        fn()
      }

      worker.postMessage({ file, md5Only })

      worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
        const data = e.data
        switch (data.type) {
          case "progress":
            onProgress?.(data.progress)
            break
          case "result":
            terminate(() => resolve(data.hash))
            break
          case "error":
            terminate(() => reject(new Error(data.error)))
            break
        }
      }

      worker.onerror = (e) => terminate(() => reject(e))
    },
  )
}
