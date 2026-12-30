import { getSettingNumber, password } from "~/store"
import { EmptyResp } from "~/types"
import { r } from "~/utils"
import { seedUploadHeaders, SetUpload, Upload } from "./types"
import { calculateRapidHashes } from "./util"
import { tryResumableUpload } from "./resumable-client"
export const FormUpload: Upload = async (
  uploadPath: string,
  file: File,
  setUpload: SetUpload,
  asTask = false,
  overwrite = false,
  rapid = false,
  seedOptions,
  precomputedMd5,
  hashSignal,
  resumable,
): Promise<undefined> => {
  const chunkSizeBytes =
    Math.max(1, getSettingNumber("multipart_chunk_size", 10)) * 1024 * 1024
  if (
    await tryResumableUpload({
      appendMode: "form-chunked",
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
    })
  ) {
    return
  }
  let oldTimestamp = new Date().valueOf()
  let oldLoaded = 0
  const form = new FormData()
  form.append("file", file)
  let headers: { [k: string]: any } = {
    "File-Path": encodeURIComponent(uploadPath),
    "As-Task": asTask,
    "Content-Type": "multipart/form-data",
    "Last-Modified": file.lastModified,
    Password: password(),
    Overwrite: overwrite.toString(),
    ...seedUploadHeaders(seedOptions),
  }
  if (precomputedMd5) {
    headers["X-File-Md5"] = precomputedMd5
  } else if (rapid) {
    const hashes = await calculateRapidHashes(file, setUpload, hashSignal)
    if (hashes) {
      headers["X-File-Md5"] = hashes.md5
      headers["X-File-Sha1"] = hashes.sha1
      headers["X-File-Sha256"] = hashes.sha256
    }
  }
  setUpload("status", "uploading")
  const resp: EmptyResp = await r.put("/fs/form", form, {
    headers: headers,
    onUploadProgress: (progressEvent) => {
      if (progressEvent.total) {
        const complete =
          ((progressEvent.loaded / progressEvent.total) * 100) | 0
        setUpload("progress", complete)

        const timestamp = new Date().valueOf()
        const duration = (timestamp - oldTimestamp) / 1000
        if (duration > 1) {
          const loaded = progressEvent.loaded - oldLoaded
          const speed = loaded / duration
          const remain = progressEvent.total - progressEvent.loaded
          const remainTime = remain / speed
          setUpload("speed", speed)
          console.log(remainTime)

          oldTimestamp = timestamp
          oldLoaded = progressEvent.loaded
        }

        if (complete === 100) {
          setUpload("status", "backending")
        }
      }
    },
  })
  if (resp.code === 200) {
    return
  } else {
    throw new Error(resp.message)
  }
}
