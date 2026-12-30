import type { Resp } from "~/types"
import type { SetUpload } from "./types"

export interface ResumableStatus {
  supported: boolean
  verify_hash_supported?: boolean
  offset: number
  temp_name?: string
}

export interface ResumablePutRespData {
  offset: number
  completed: boolean
  temp_name?: string
}

export interface ResumableSessionInitData {
  storage_mode: "target_dir" | "local_staging"
  chunk_size: number
  total_chunks: number
  uploaded_chunks: number[]
  verify_hash_supported: boolean
  resumed: boolean
  session_dir: string
}

export type ResumableMode = "stream-single" | "stream-chunked" | "form-chunked"

export type ResumablePost<T = ResumableStatus | null> = (
  url: string,
  data: unknown,
  config: { headers: Record<string, string> },
) => Promise<Resp<T>>

export type ResumablePut<T = ResumablePutRespData | null> = (
  url: string,
  data: Blob | FormData,
  config: {
    headers: Record<string, string>
    onUploadProgress?: (event: { loaded?: number; total?: number }) => void
  },
) => Promise<Resp<T>>

export interface UploadResumableOptions {
  mode: ResumableMode
  uploadPath: string
  file: File
  overwrite: boolean
  offset: number
  chunkSize?: number
  password: string
  hashHeaders?: Record<string, string>
  verifySha256?: string
  setUpload: SetUpload
  now?: () => number
}

export async function probeResumableWith(
  post: ResumablePost<ResumableStatus | null>,
  uploadPath: string,
  fileSize: number,
  overwrite: boolean,
  pwd: string,
): Promise<ResumableStatus> {
  const resp = await post("/fs/resumable_status", undefined, {
    headers: {
      "File-Path": encodeURIComponent(uploadPath),
      "X-File-Size": String(fileSize),
      Overwrite: overwrite.toString(),
      Password: pwd,
    },
  })
  if (resp.code === 200 && resp.data?.supported === true) {
    const rawOffset = Number(resp.data.offset) || 0
    return {
      supported: true,
      verify_hash_supported: resp.data.verify_hash_supported === true,
      offset: Math.max(0, Math.min(rawOffset, fileSize)),
      temp_name: resp.data.temp_name,
    }
  }
  if (
    resp.code === -1 ||
    (resp.code >= 400 &&
      resp.code < 500 &&
      resp.code !== 404 &&
      resp.code !== 405)
  ) {
    throw new Error(resp.message)
  }
  return { supported: false, verify_hash_supported: false, offset: 0 }
}

export async function uploadResumableWith(
  put: ResumablePut<ResumablePutRespData | null>,
  probe: () => Promise<ResumableStatus>,
  opts: UploadResumableOptions,
): Promise<void> {
  const {
    mode,
    uploadPath,
    file,
    overwrite,
    chunkSize = 10 * 1024 * 1024,
    password,
    hashHeaders,
    verifySha256,
    setUpload,
  } = opts
  const now = opts.now ?? (() => Date.now())

  let curOffset = Math.max(0, Math.min(opts.offset, file.size))
  let lastTimestamp = now()
  let lastLoaded = 0
  let sentBeforeChunk = 0
  let resyncedForOffset: number | undefined

  const reportProgress = (loaded: number, isFinal: boolean) => {
    const totalDone = Math.min(curOffset + loaded, file.size)
    const complete = ((totalDone / file.size) * 100) | 0
    setUpload("progress", complete)

    const currentSent = sentBeforeChunk + loaded
    const timestamp = now()
    const duration = (timestamp - lastTimestamp) / 1000
    if (duration >= 1) {
      const speed = (currentSent - lastLoaded) / duration
      if (speed >= 0) setUpload("speed", speed)
      lastTimestamp = timestamp
      lastLoaded = currentSent
    }

    if (isFinal && totalDone >= file.size) {
      setUpload("status", "backending")
    }
  }

  setUpload("status", "uploading")
  setUpload("progress", ((curOffset / file.size) * 100) | 0)

  const endpoint = mode === "form-chunked" ? "/fs/form" : "/fs/put"

  for (;;) {
    const remaining = file.size - curOffset
    const isSingle = mode === "stream-single"
    const sliceLen = isSingle ? remaining : Math.min(chunkSize, remaining)
    const isFinal = curOffset + sliceLen >= file.size
    const slice =
      sliceLen > 0 ? file.slice(curOffset, curOffset + sliceLen) : new Blob([])

    let body: Blob | FormData = slice
    const headers: Record<string, string> = {
      "File-Path": encodeURIComponent(uploadPath),
      "Last-Modified": String(file.lastModified),
      Password: password,
      Overwrite: overwrite.toString(),
      "X-Resumable": "true",
      "X-Upload-Offset": String(curOffset),
      "X-File-Size": String(file.size),
      ...(hashHeaders ?? {}),
    }
    if (isFinal && verifySha256) {
      headers["X-Verify-Sha256"] = verifySha256
    }

    if (mode === "form-chunked") {
      const form = new FormData()
      form.append("file", slice, file.name)
      body = form
      headers["Content-Type"] = "multipart/form-data"
    } else {
      headers["Content-Type"] = file.type || "application/octet-stream"
    }

    const resp = await put(endpoint, body, {
      headers,
      onUploadProgress: (progressEvent) => {
        const loaded = Math.min(progressEvent.loaded ?? 0, sliceLen)
        reportProgress(loaded, isFinal)
      },
    })

    if (resp.code === 409 && !isSingle && resyncedForOffset !== curOffset) {
      const latest = await probe()
      if (latest.supported && latest.offset !== curOffset) {
        resyncedForOffset = curOffset
        curOffset = latest.offset
        setUpload("progress", ((curOffset / file.size) * 100) | 0)
        continue
      }
    }

    if (resp.code !== 200) {
      throw new Error(resp.message || "upload failed")
    }

    sentBeforeChunk += sliceLen
    const serverOffset = resp.data?.offset
    curOffset =
      typeof serverOffset === "number"
        ? Math.max(0, Math.min(serverOffset, file.size))
        : curOffset + sliceLen

    setUpload("progress", ((curOffset / file.size) * 100) | 0)
    if (resp.data?.completed || curOffset >= file.size) {
      return
    }
  }
}

export interface UploadResumableSessionOptions {
  uploadPath: string
  file: File
  overwrite: boolean
  chunkSizeBytes: number
  fingerprint: string
  verifyHash: boolean
  password: string
  hashChunk: (blob: Blob) => Promise<string>
  getFileSha256: () => Promise<string>
  setUpload: SetUpload
  concurrency?: number
  now?: () => number
}

export async function initResumableSessionWith(
  post: ResumablePost<ResumableSessionInitData | null>,
  opts: Pick<
    UploadResumableSessionOptions,
    | "uploadPath"
    | "file"
    | "overwrite"
    | "chunkSizeBytes"
    | "fingerprint"
    | "verifyHash"
    | "password"
  >,
): Promise<ResumableSessionInitData> {
  const resp = await post("/fs/resumable_session/init", undefined, {
    headers: {
      "File-Path": encodeURIComponent(opts.uploadPath),
      "X-File-Size": String(opts.file.size),
      "X-Chunk-Size": String(opts.chunkSizeBytes),
      "X-File-Fingerprint": opts.fingerprint,
      "X-Verify-Hash": opts.verifyHash ? "true" : "false",
      Overwrite: opts.overwrite.toString(),
      Password: opts.password,
    },
  })
  if (resp.code !== 200 || !resp.data) {
    throw new Error(resp.message || "failed to init resumable session")
  }
  return resp.data
}

export async function uploadResumableSessionWith(
  post: ResumablePost<any>,
  put: ResumablePut<any>,
  opts: UploadResumableSessionOptions,
): Promise<void> {
  const {
    uploadPath,
    file,
    overwrite,
    fingerprint,
    verifyHash,
    password,
    hashChunk,
    getFileSha256,
    setUpload,
    concurrency = 3,
  } = opts
  const now = opts.now ?? (() => Date.now())

  const init = await initResumableSessionWith(post, opts)
  const chunkSize = init.chunk_size
  const totalChunks = init.total_chunks
  const shouldVerify = verifyHash && init.verify_hash_supported === true
  const chunkLen = (idx: number) =>
    idx === totalChunks - 1 ? file.size - idx * chunkSize : chunkSize

  const have = new Set(init.uploaded_chunks ?? [])
  const missing: number[] = []
  let reusedBytes = 0
  for (let i = 0; i < totalChunks; i++) {
    if (have.has(i)) {
      reusedBytes += chunkLen(i)
    } else {
      missing.push(i)
    }
  }

  let ackedNewBytes = 0
  const inflight: Record<number, number> = {}
  let peakDone = reusedBytes
  let lastTimestamp = now()
  let lastNewBytes = 0

  const report = () => {
    let inflightSum = 0
    for (const v of Object.values(inflight)) inflightSum += v
    const currentNew = ackedNewBytes + inflightSum
    peakDone = Math.max(peakDone, Math.min(reusedBytes + currentNew, file.size))
    setUpload("progress", ((peakDone / file.size) * 100) | 0)
    const timestamp = now()
    const duration = (timestamp - lastTimestamp) / 1000
    if (duration >= 1) {
      const speed = (currentNew - lastNewBytes) / duration
      if (speed >= 0) setUpload("speed", speed)
      lastTimestamp = timestamp
      lastNewBytes = currentNew
    }
  }

  setUpload("status", "uploading")
  setUpload("progress", ((reusedBytes / file.size) * 100) | 0)

  let next = 0
  let fatal: Error | undefined
  const worker = async () => {
    for (;;) {
      if (fatal) return
      const pos = next++
      if (pos >= missing.length) return
      const idx = missing[pos]
      const len = chunkLen(idx)
      const start = idx * chunkSize
      const slice = file.slice(start, start + len)

      try {
        const headers: Record<string, string> = {
          "File-Path": encodeURIComponent(uploadPath),
          "X-File-Size": String(file.size),
          "X-Chunk-Index": String(idx),
          "X-File-Fingerprint": fingerprint,
          "Content-Type": "application/octet-stream",
          Password: password,
        }
        if (shouldVerify) {
          headers["X-Chunk-Sha256"] = await hashChunk(slice)
        }
        const resp = await put("/fs/resumable_session/chunk", slice, {
          headers,
          onUploadProgress: (e) => {
            inflight[idx] = Math.min(e.loaded ?? 0, len)
            report()
          },
        })
        delete inflight[idx]
        if (resp.code !== 200) {
          throw new Error(resp.message || `chunk ${idx} upload failed`)
        }
        ackedNewBytes += len
        report()
      } catch (err) {
        delete inflight[idx]
        fatal = err instanceof Error ? err : new Error(String(err))
        return
      }
    }
  }

  if (missing.length > 0) {
    await Promise.all(
      Array.from({ length: Math.min(concurrency, missing.length) }, worker),
    )
  }
  if (fatal) throw fatal

  setUpload("speed", 0)
  const completeHeaders: Record<string, string> = {
    "File-Path": encodeURIComponent(uploadPath),
    "X-File-Size": String(file.size),
    "X-File-Fingerprint": fingerprint,
    "Content-Type": file.type || "application/octet-stream",
    "Last-Modified": String(file.lastModified),
    Overwrite: overwrite.toString(),
    Password: password,
  }
  if (shouldVerify) {
    completeHeaders["X-File-Sha256"] = await getFileSha256()
  }
  setUpload("status", "backending")
  const fin = await post("/fs/resumable_session/complete", undefined, {
    headers: completeHeaders,
  })
  if (fin.code !== 200) {
    throw new Error(fin.message || "failed to complete resumable session")
  }
  setUpload("progress", 100)
}
