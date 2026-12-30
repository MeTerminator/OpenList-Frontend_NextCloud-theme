import { password } from "~/store"
import { r } from "~/utils"
import type {
  SetUpload,
  UploadResumableConfig,
  UploadSeedOptions,
} from "./types"
import {
  calculateRapidHashes,
  calculateSha256,
  computeSampleFingerprint,
} from "./util"
import { buildFileHashCacheKey, fileHashCache } from "./hash-cache"
import {
  probeResumableWith,
  uploadResumableSessionWith,
  uploadResumableWith,
  type ResumableMode,
  type ResumablePost,
  type ResumablePut,
  type ResumableStatus,
} from "./resumable"

export const probeResumable = (
  uploadPath: string,
  fileSize: number,
  overwrite: boolean,
): Promise<ResumableStatus> =>
  probeResumableWith(
    r.post as unknown as ResumablePost,
    uploadPath,
    fileSize,
    overwrite,
    password(),
  )

const uploadResumable = (
  mode: ResumableMode,
  uploadPath: string,
  file: File,
  setUpload: SetUpload,
  overwrite: boolean,
  offset: number,
  hashHeaders?: Record<string, string>,
  chunkSize?: number,
  verifySha256?: string,
): Promise<void> =>
  uploadResumableWith(
    r.put as unknown as ResumablePut,
    () => probeResumable(uploadPath, file.size, overwrite),
    {
      mode,
      uploadPath,
      file,
      overwrite,
      offset,
      chunkSize,
      password: password(),
      hashHeaders,
      verifySha256,
      setUpload,
    },
  )

export const resolveRapidHashHeaders = async (
  file: File,
  setUpload: SetUpload,
  offset: number,
  rapid: boolean,
  precomputedMd5?: string,
  hashSignal?: AbortSignal,
): Promise<Record<string, string>> => {
  const hashHeaders: Record<string, string> = {}
  if (precomputedMd5) {
    hashHeaders["X-File-Md5"] = precomputedMd5
  } else if (rapid && offset === 0) {
    const hashes = await calculateRapidHashes(file, setUpload, hashSignal)
    if (hashes) {
      hashHeaders["X-File-Md5"] = hashes.md5
      hashHeaders["X-File-Sha1"] = hashes.sha1
      hashHeaders["X-File-Sha256"] = hashes.sha256
    }
  }
  return hashHeaders
}

const resolveVerifySha256 = async (
  file: File,
  setUpload: SetUpload,
  verifyHash: boolean,
  verifyHashSupported: boolean | undefined,
  cacheKey: string,
  existingSha256?: string,
): Promise<string | undefined> => {
  if (!verifyHash || !verifyHashSupported) return undefined
  if (existingSha256) {
    fileHashCache.set(cacheKey, existingSha256)
    return existingSha256
  }
  const cached = fileHashCache.get(cacheKey)
  if (cached) return cached
  setUpload("status", "hashing")
  setUpload("progress", 0)
  const digest = await calculateSha256(file, (p) =>
    setUpload("progress", p | 0),
  )
  fileHashCache.set(cacheKey, digest)
  return digest
}

const isHashMismatchError = (err: unknown): boolean =>
  err instanceof Error && /hash verification failed/i.test(err.message)

export async function tryResumableUpload(opts: {
  appendMode: ResumableMode
  uploadPath: string
  file: File
  setUpload: SetUpload
  asTask: boolean
  overwrite: boolean
  rapid: boolean
  seedOptions?: UploadSeedOptions
  precomputedMd5?: string
  hashSignal?: AbortSignal
  resumable?: UploadResumableConfig
  chunkSizeBytes: number
}): Promise<boolean> {
  const {
    appendMode,
    uploadPath,
    file,
    setUpload,
    asTask,
    overwrite,
    rapid,
    seedOptions,
    precomputedMd5,
    hashSignal,
    resumable,
    chunkSizeBytes,
  } = opts
  if (
    !resumable?.enabled ||
    asTask ||
    seedOptions?.formats.length ||
    file.size <= 0
  ) {
    return false
  }

  if (resumable.mode === "session") {
    const fingerprint = await computeSampleFingerprint(file)
    const cacheKey = buildFileHashCacheKey(file, fingerprint)
    const sessionChunkBytes = Math.max(1, resumable.chunkSizeMB) * 1024 * 1024
    try {
      await uploadResumableSessionWith(
        r.post as unknown as ResumablePost<any>,
        r.put as unknown as ResumablePut<any>,
        {
          uploadPath,
          file,
          overwrite,
          chunkSizeBytes: sessionChunkBytes,
          fingerprint,
          verifyHash: resumable.verifyHash,
          password: password(),
          hashChunk: (blob) => calculateSha256(blob),
          getFileSha256: async () => {
            const cached = fileHashCache.get(cacheKey)
            if (cached) return cached
            setUpload("status", "hashing")
            setUpload("progress", 0)
            const digest = await calculateSha256(file, (p) =>
              setUpload("progress", p | 0),
            )
            fileHashCache.set(cacheKey, digest)
            return digest
          },
          setUpload,
        },
      )
    } catch (err) {
      if (isHashMismatchError(err)) fileHashCache.delete(cacheKey)
      throw err
    }
    return true
  }

  const status = await probeResumable(uploadPath, file.size, overwrite)
  if (!status.supported) {
    return false
  }
  const hashHeaders = await resolveRapidHashHeaders(
    file,
    setUpload,
    status.offset,
    rapid,
    precomputedMd5,
    hashSignal,
  )
  let verifySha256: string | undefined
  let cacheKey: string | undefined
  if (resumable.verifyHash && status.verify_hash_supported) {
    const fingerprint = await computeSampleFingerprint(file)
    cacheKey = buildFileHashCacheKey(file, fingerprint)
    verifySha256 = await resolveVerifySha256(
      file,
      setUpload,
      resumable.verifyHash,
      status.verify_hash_supported,
      cacheKey,
      hashHeaders["X-File-Sha256"],
    )
  }
  try {
    await uploadResumable(
      appendMode,
      uploadPath,
      file,
      setUpload,
      overwrite,
      status.offset,
      hashHeaders,
      chunkSizeBytes,
      verifySha256,
    )
  } catch (err) {
    if (cacheKey && isHashMismatchError(err)) fileHashCache.delete(cacheKey)
    throw err
  }
  return true
}
