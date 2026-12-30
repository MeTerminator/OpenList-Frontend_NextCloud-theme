import { getSettingBool, objStore, password } from "~/store"
import { FormUpload } from "./form"
import { StreamUpload } from "./stream"
import { HttpDirectUpload } from "./direct"
import { MultipartUpload } from "./multipart"
import { Upload } from "./types"
import { withRapidUpload } from "./rapid"
import { calculateHash } from "./util"
import { r } from "~/utils"
import type { PResp } from "~/types"

type Uploader = {
  upload: Upload
  name: string
  available: () => boolean
}

// All upload methods
//
// 分片上传统一采用官方 multipart 协议（/fs/multipart/*），GO / TS 后端共用
// 同一 API 契约；后端实现可不同（TS 内部桥接到会话分片）。后端对不支持分片
// 的存储返回 data:null，前端 multipart 自动回退到流式上传。
const AllUploads: Uploader[] = [
  {
    name: "Multipart",
    upload: MultipartUpload,
    available: () => getSettingBool("multipart_enabled"),
  },
  {
    name: "HTTP Direct",
    upload: HttpDirectUpload,
    available: () => {
      return objStore.direct_upload_tools?.includes("HttpDirect") || false
    },
  },
  {
    name: "Stream",
    upload: StreamUpload,
    available: () => true,
  },
  {
    name: "Form",
    upload: FormUpload,
    available: () => true,
  },
]

export const getUploads = (): Pick<Uploader, "name" | "upload">[] => {
  const available = AllUploads.filter((u) => u.available())
  if (objStore.provider !== "123Pan") return available
  return available.map(({ name, upload }) => ({
    name,
    upload: withRapidUpload(
      upload,
      async (file, progress, signal) =>
        (await calculateHash(file, progress, true, signal)).md5,
      (headers): PResp<{ reuse: boolean } | null> =>
        r.post("/fs/rapid_upload", undefined, {
          headers: { ...headers, Password: password() },
        }),
    ),
  }))
}
