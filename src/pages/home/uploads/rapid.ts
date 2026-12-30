import type { Resp } from "~/types"
import type { Upload } from "./types"

type Probe = (
  headers: Record<string, string>,
) => Promise<Resp<{ reuse: boolean } | null>>
type Digest = (
  file: File,
  progress: (value: number) => void,
  signal?: AbortSignal,
) => Promise<string>

// Capture the destination when the batch is queued. The user may navigate
// to a different mount before this job starts.
export function withRapidUpload(
  upload: Upload,
  digest: Digest,
  probe: Probe,
): Upload {
  return async (
    path,
    file,
    set,
    task,
    overwrite,
    rapid,
    seed,
    _precomputedMd5,
    hashSignal,
    resumable,
  ) => {
    if (!rapid || !file.size || seed?.formats.length) {
      return upload(
        path,
        file,
        set,
        task,
        overwrite,
        rapid,
        seed,
        undefined,
        hashSignal,
        resumable,
      )
    }
    let md5: string | undefined
    if (!hashSignal?.aborted) {
      set("status", "hashing")
      try {
        md5 = await digest(
          file,
          (p) => set("progress", Math.floor(p)),
          hashSignal,
        )
      } catch {
        // A browser without worker support or an aborted hash can still upload normally.
      }
    }
    if (hashSignal?.aborted) {
      md5 = undefined
    }
    if (md5) {
      set("status", "backending")
      const response = await probe({
        "File-Path": encodeURIComponent(path),
        "X-File-Size": String(file.size),
        "X-File-Md5": md5,
        Overwrite: String(overwrite),
      })
      if (response.code === 200 && response.data?.reuse === true) return
      // Do not send content after an authorization failure or a conflict.
      if (
        response.code === -1 ||
        (response.code >= 400 && response.code < 500 && response.code !== 404)
      ) {
        throw new Error(response.message)
      }
    }
    set("progress", 0)
    return upload(
      path,
      file,
      set,
      task,
      overwrite,
      false,
      seed,
      md5,
      hashSignal,
      resumable,
    )
  }
}
