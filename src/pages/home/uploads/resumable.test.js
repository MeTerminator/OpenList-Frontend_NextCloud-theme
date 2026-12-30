import test from "node:test"
import assert from "node:assert/strict"
import {
  probeResumableWith,
  uploadResumableSessionWith,
  uploadResumableWith,
} from "./resumable.ts"
import { buildFileHashCacheKey, createHashCache } from "./hash-cache.ts"

function makeFakeFile(content, name = "demo.bin") {
  const bytes = new TextEncoder().encode(content)
  return {
    name,
    size: bytes.byteLength,
    type: "application/octet-stream",
    lastModified: 1700000000000,
    slice(start, end) {
      return new Blob([bytes.slice(start, end)])
    },
  }
}

test("probeResumableWith returns supported offset and clamps bounds", async () => {
  const status = await probeResumableWith(
    async (url, _data, config) => {
      assert.equal(url, "/fs/resumable_status")
      assert.equal(
        config.headers["File-Path"],
        encodeURIComponent("/dir/a b.bin"),
      )
      assert.equal(config.headers["X-File-Size"], "100")
      assert.equal(config.headers["Overwrite"], "false")
      assert.equal(config.headers["Password"], "secret")
      return {
        code: 200,
        data: {
          supported: true,
          offset: 40,
          temp_name: "a b.bin.openlist100tempupload",
        },
      }
    },
    "/dir/a b.bin",
    100,
    false,
    "secret",
  )
  assert.deepEqual(status, {
    supported: true,
    verify_hash_supported: false,
    offset: 40,
    temp_name: "a b.bin.openlist100tempupload",
  })

  const clamped = await probeResumableWith(
    async () => ({ code: 200, data: { supported: true, offset: 999 } }),
    "/dir/a.bin",
    100,
    true,
    "",
  )
  assert.equal(clamped.offset, 100)
})

test("probeResumableWith handles unsupported, 404/405 fallback, and 403 error", async () => {
  for (const resp of [
    { code: 200, data: { supported: false, offset: 0 } },
    { code: 404, message: "not found" },
    { code: 405, message: "not allowed" },
  ]) {
    const res = await probeResumableWith(async () => resp, "/a", 10, false, "")
    assert.deepEqual(res, {
      supported: false,
      verify_hash_supported: false,
      offset: 0,
    })
  }

  await assert.rejects(
    probeResumableWith(
      async () => ({ code: 403, message: "file exists" }),
      "/a",
      10,
      false,
      "",
    ),
    /file exists/,
  )
})

test("uploadResumableWith uploads sequentially in chunks and resumes from offset", async () => {
  const file = makeFakeFile("0123456789ABCDEF")
  const sent = []
  const updates = []

  await uploadResumableWith(
    async (url, data, config) => {
      assert.equal(url, "/fs/put")
      const text = await data.text()
      sent.push({
        offset: config.headers["X-Upload-Offset"],
        size: config.headers["X-File-Size"],
        text,
      })
      config.onUploadProgress?.({ loaded: text.length, total: text.length })
      const next = Number(config.headers["X-Upload-Offset"]) + text.length
      return { code: 200, data: { offset: next, completed: next >= file.size } }
    },
    async () => ({ supported: true, offset: 0 }),
    {
      mode: "stream-chunked",
      uploadPath: "/demo.bin",
      file,
      overwrite: true,
      offset: 6,
      chunkSize: 5,
      password: "",
      setUpload: (k, v) => updates.push([k, v]),
    },
  )

  assert.deepEqual(sent, [
    { offset: "6", size: "16", text: "6789A" },
    { offset: "11", size: "16", text: "BCDEF" },
  ])
  assert.ok(updates.some(([k, v]) => k === "status" && v === "backending"))
})

test("uploadResumableWith sends 0-byte finalize request when offset equals file size", async () => {
  const file = makeFakeFile("hello")
  let received = null

  await uploadResumableWith(
    async (_url, data, config) => {
      received = { offset: config.headers["X-Upload-Offset"], len: data.size }
      return { code: 200, data: { offset: 5, completed: true } }
    },
    async () => ({ supported: true, offset: 5 }),
    {
      mode: "stream-single",
      uploadPath: "/hello",
      file,
      overwrite: false,
      offset: 5,
      password: "",
      setUpload: () => {},
    },
  )

  assert.deepEqual(received, { offset: "5", len: 0 })
})

test("uploadResumableWith resyncs once on 409 offset mismatch", async () => {
  const file = makeFakeFile("0123456789")
  const offsets = []
  let first = true

  await uploadResumableWith(
    async (_url, data, config) => {
      const off = Number(config.headers["X-Upload-Offset"])
      offsets.push(off)
      if (first) {
        first = false
        return { code: 409, message: "offset mismatch" }
      }
      const len = data.size
      return {
        code: 200,
        data: { offset: off + len, completed: off + len >= file.size },
      }
    },
    async () => ({ supported: true, offset: 4 }),
    {
      mode: "stream-chunked",
      uploadPath: "/resync.bin",
      file,
      overwrite: true,
      offset: 0,
      chunkSize: 6,
      password: "",
      setUpload: () => {},
    },
  )

  assert.deepEqual(offsets, [0, 4])
})

test("uploadResumableWith reports speed strictly from newly sent bytes", async () => {
  const file = makeFakeFile("0".repeat(1000))
  let t = 1000
  const speeds = []

  await uploadResumableWith(
    async (_url, data, config) => {
      t += 2000
      config.onUploadProgress?.({ loaded: data.size, total: data.size })
      return { code: 200, data: { offset: file.size, completed: true } }
    },
    async () => ({ supported: true, offset: 800 }),
    {
      mode: "stream-single",
      uploadPath: "/speed.bin",
      file,
      overwrite: false,
      offset: 800,
      password: "",
      setUpload: (k, v) => {
        if (k === "speed") speeds.push(v)
      },
      now: () => t,
    },
  )

  // 200 newly sent bytes over 2s = 100 B/s (not 1000/2 = 500 B/s)
  assert.deepEqual(speeds, [100])
})

test("uploadResumableWith sends X-Verify-Sha256 only on final request", async () => {
  const file = makeFakeFile("0123456789")
  const verifyHeaders = []
  const digest = "a".repeat(64)

  await uploadResumableWith(
    async (_url, data, config) => {
      verifyHeaders.push(config.headers["X-Verify-Sha256"])
      const off = Number(config.headers["X-Upload-Offset"])
      const next = off + data.size
      return { code: 200, data: { offset: next, completed: next >= file.size } }
    },
    async () => ({ supported: true, offset: 0 }),
    {
      mode: "stream-chunked",
      uploadPath: "/verify.bin",
      file,
      overwrite: true,
      offset: 0,
      chunkSize: 6,
      password: "",
      verifySha256: digest,
      setUpload: () => {},
    },
  )

  assert.deepEqual(verifyHeaders, [undefined, digest])
})

test("uploadResumableSessionWith resumes missing chunks and verifies hashes when supported", async () => {
  const file = makeFakeFile("AAAAABBBBBCCCC")
  const uploaded = []
  let completeHeaders = null
  let chunkHashCalls = 0
  let fileHashCalls = 0

  await uploadResumableSessionWith(
    async (url, _data, config) => {
      if (url === "/fs/resumable_session/init") {
        return {
          code: 200,
          data: {
            storage_mode: "target_dir",
            chunk_size: 5,
            total_chunks: 3,
            uploaded_chunks: [0],
            verify_hash_supported: true,
            resumed: true,
            session_dir: "demo.bin.openlisttempupload",
          },
        }
      }
      completeHeaders = config.headers
      return { code: 200, data: { completed: true } }
    },
    async (_url, data, config) => {
      uploaded.push({
        idx: config.headers["X-Chunk-Index"],
        text: await data.text(),
        hash: config.headers["X-Chunk-Sha256"],
      })
      return {
        code: 200,
        data: { index: Number(config.headers["X-Chunk-Index"]) },
      }
    },
    {
      uploadPath: "/demo.bin",
      file,
      overwrite: false,
      chunkSizeBytes: 5,
      fingerprint: "fp1",
      verifyHash: true,
      password: "p",
      hashChunk: async (blob) => `ch-${++chunkHashCalls}-${blob.size}`,
      getFileSha256: async () => {
        fileHashCalls++
        return "f".repeat(64)
      },
      setUpload: () => {},
      concurrency: 1,
    },
  )

  assert.deepEqual(uploaded, [
    { idx: "1", text: "BBBBB", hash: "ch-1-5" },
    { idx: "2", text: "CCCC", hash: "ch-2-4" },
  ])
  assert.equal(chunkHashCalls, 2)
  assert.equal(fileHashCalls, 1)
  assert.equal(completeHeaders["X-File-Sha256"], "f".repeat(64))
})

test("uploadResumableSessionWith skips hashing when verify_hash_supported is false", async () => {
  const file = makeFakeFile("cloud-data")
  let hashCalled = false

  await uploadResumableSessionWith(
    async (url) => {
      if (url === "/fs/resumable_session/init") {
        return {
          code: 200,
          data: {
            storage_mode: "local_staging",
            chunk_size: 20,
            total_chunks: 1,
            uploaded_chunks: [],
            verify_hash_supported: false,
            resumed: false,
            session_dir: "demo.bin.openlisttempupload",
          },
        }
      }
      return { code: 200, data: { completed: true } }
    },
    async (_url, _data, config) => {
      assert.equal(config.headers["X-Chunk-Sha256"], undefined)
      return { code: 200, data: { index: 0 } }
    },
    {
      uploadPath: "/demo.bin",
      file,
      overwrite: true,
      chunkSizeBytes: 20,
      fingerprint: "fp-cloud",
      verifyHash: true,
      password: "",
      hashChunk: async () => {
        hashCalled = true
        return "never"
      },
      getFileSha256: async () => {
        hashCalled = true
        return "never"
      },
      setUpload: () => {},
    },
  )

  assert.equal(hashCalled, false)
})

test("uploadResumableSessionWith propagates 422 hash mismatch errors", async () => {
  const file = makeFakeFile("bad")
  await assert.rejects(
    uploadResumableSessionWith(
      async () => ({
        code: 200,
        data: {
          storage_mode: "target_dir",
          chunk_size: 10,
          total_chunks: 1,
          uploaded_chunks: [],
          verify_hash_supported: true,
          resumed: false,
          session_dir: "bad.openlisttempupload",
        },
      }),
      async () => ({ code: 422, message: "chunk hash verification failed" }),
      {
        uploadPath: "/bad",
        file,
        overwrite: false,
        chunkSizeBytes: 10,
        fingerprint: "fp-bad",
        verifyHash: true,
        password: "",
        hashChunk: async () => "h",
        getFileSha256: async () => "f",
        setUpload: () => {},
      },
    ),
    /chunk hash verification failed/,
  )
})

test("createHashCache persists, evicts LRU entries, deletes, and handles storage errors", () => {
  const store = new Map()
  const fakeStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  }
  const cache = createHashCache(fakeStorage, 2)
  const k1 = buildFileHashCacheKey(
    { name: "a.bin", size: 1, lastModified: 1 },
    "fp1",
  )
  const k2 = buildFileHashCacheKey(
    { name: "b.bin", size: 2, lastModified: 2 },
    "fp2",
  )
  const k3 = buildFileHashCacheKey(
    { name: "c.bin", size: 3, lastModified: 3 },
    "fp3",
  )

  cache.set(k1, "h1")
  cache.set(k2, "h2")
  // Touch k1 so k2 becomes least-recently-used
  assert.equal(cache.get(k1), "h1")
  cache.set(k3, "h3")
  assert.equal(cache.get(k2), undefined)
  assert.equal(cache.get(k1), "h1")
  assert.equal(cache.get(k3), "h3")

  // Reloading from storage keeps persisted entries
  const reloaded = createHashCache(fakeStorage, 2)
  assert.equal(reloaded.get(k1), "h1")
  reloaded.delete(k1)
  assert.equal(reloaded.get(k1), undefined)

  // Storage throwing errors never breaks callers
  const broken = createHashCache({
    getItem: () => {
      throw new Error("blocked")
    },
    setItem: () => {
      throw new Error("quota")
    },
  })
  broken.set(k1, "hx")
  assert.equal(broken.get(k1), "hx")
})
