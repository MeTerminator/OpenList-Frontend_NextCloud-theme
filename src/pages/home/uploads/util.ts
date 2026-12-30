import { sha256 } from "hash-wasm"
import { SetUpload, UploadFileProps } from "./types"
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

const runHashWorker = async (
  file: Blob,
  opts: {
    onProgress?: (progress: number) => void
    md5Only?: boolean
    sha256Only?: boolean
    signal?: AbortSignal
  },
) => {
  const { onProgress, md5Only = false, sha256Only = false, signal } = opts
  if (signal?.aborted) {
    throw new DOMException("Hash calculation aborted", "AbortError")
  }
  return new Promise<{ md5: string; sha1: string; sha256: string }>(
    (resolve, reject) => {
      const worker = new HashWorker()

      const cleanup = () => {
        signal?.removeEventListener("abort", onAbort)
        worker.terminate()
      }

      const onAbort = () => {
        cleanup()
        reject(new DOMException("Hash calculation aborted", "AbortError"))
      }

      signal?.addEventListener("abort", onAbort, { once: true })

      worker.postMessage({ file, md5Only, sha256Only })

      worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
        const data = e.data
        switch (data.type) {
          case "progress":
            onProgress?.(data.progress)
            break
          case "result":
            cleanup()
            resolve(data.hash)
            break
          case "error":
            cleanup()
            reject(new Error(data.error))
            break
        }
      }

      worker.onerror = (e) => {
        cleanup()
        reject(e)
      }
    },
  )
}

export const calculateHash = async (
  file: File,
  onProgress?: (progress: number) => void,
  md5Only = false,
  signal?: AbortSignal,
) => runHashWorker(file, { onProgress, md5Only, signal })

export const calculateSha256 = async (
  blob: Blob,
  onProgress?: (progress: number) => void,
  signal?: AbortSignal,
): Promise<string> => {
  const result = await runHashWorker(blob, {
    onProgress,
    sha256Only: true,
    signal,
  })
  return result.sha256
}

export const computeSampleFingerprint = async (file: File): Promise<string> => {
  const sampleSize = 64 * 1024
  const size = file.size
  const parts: Uint8Array[] = [new TextEncoder().encode(`${size}:`)]
  const readSlice = async (start: number, end: number) => {
    const buf = await file.slice(start, end).arrayBuffer()
    parts.push(new Uint8Array(buf))
  }
  if (size <= sampleSize * 3) {
    await readSlice(0, size)
  } else {
    const mid = Math.floor((size - sampleSize) / 2)
    await readSlice(0, sampleSize)
    await readSlice(mid, mid + sampleSize)
    await readSlice(size - sampleSize, size)
  }
  let total = 0
  for (const p of parts) total += p.byteLength
  const merged = new Uint8Array(total)
  let offset = 0
  for (const p of parts) {
    merged.set(p, offset)
    offset += p.byteLength
  }
  return sha256(merged)
}

export const calculateRapidHashes = async (
  file: File,
  setUpload: SetUpload,
  signal?: AbortSignal,
): Promise<{ md5: string; sha1: string; sha256: string } | undefined> => {
  if (signal?.aborted) return undefined
  setUpload("status", "hashing")
  try {
    return await calculateHash(
      file,
      (p) => setUpload("progress", p | 0),
      false,
      signal,
    )
  } catch (error) {
    if (signal?.aborted) {
      setUpload("progress", 0)
      return undefined
    }
    throw error
  }
}
