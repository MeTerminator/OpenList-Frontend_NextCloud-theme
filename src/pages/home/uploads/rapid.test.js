import test from "node:test"
import assert from "node:assert/strict"
import { withRapidUpload } from "./rapid.ts"

const file = { size: 1024 }
const digest = "0123456789abcdef0123456789abcdef"
const path = "/云盘/a b.zip"

function setup(response, hashFails = false) {
  const calls = []
  const run = withRapidUpload(
    async (...args) => {
      calls.push(["body", args[1], args[5], args[7]])
    },
    async () => {
      calls.push("hash")
      if (hashFails) throw Error()
      return digest
    },
    async (headers) => {
      calls.push("probe")
      assert.deepEqual(headers, {
        "File-Path": encodeURIComponent(path),
        "X-File-Md5": digest,
        "X-File-Size": "1024",
        Overwrite: "false",
      })
      return response
    },
  )
  return {
    calls,
    run: (rapid = true, seed) =>
      run(path, file, () => {}, false, false, rapid, seed),
  }
}
test("123Pan hit sends metadata only", async () => {
  const { run, calls } = setup({ code: 200, data: { reuse: true } })
  await run()
  assert.deepEqual(calls, ["hash", "probe"])
})
test("miss and unsupported server upload once with the same MD5", async () => {
  for (const response of [
    { code: 200, data: { reuse: false } },
    { code: 404 },
    { code: 500 },
  ]) {
    const { run, calls } = setup(response)
    await run()
    assert.deepEqual(calls, ["hash", "probe", ["body", file, false, digest]])
  }
})
test("permission and conflict errors stop before body upload", async () => {
  const { run, calls } = setup({ code: 403, message: "file exists" })
  await assert.rejects(run(), /file exists/)
  assert.deepEqual(calls, ["hash", "probe"])
})
test("worker failure falls back without hashing again", async () => {
  const { run, calls } = setup(null, true)
  await run()
  assert.deepEqual(calls, ["hash", ["body", file, false, undefined]])
})
test("disabled rapid uploads and sidecars keep the original uploader", async () => {
  const { run, calls } = setup(null)
  await run(false)
  await run(true, { formats: ["cas"] })
  assert.deepEqual(calls, [
    ["body", file, false, undefined],
    ["body", file, true, undefined],
  ])
})
test("aborting hash skips rapid probe and uploads body directly", async () => {
  const calls = []
  const controller = new AbortController()
  const run = withRapidUpload(
    async (...args) => {
      calls.push(["body", args[1], args[5], args[7]])
    },
    async (_file, _progress, signal) => {
      calls.push("hash")
      controller.abort()
      assert.equal(signal?.aborted, true)
      throw new DOMException("Hash calculation aborted", "AbortError")
    },
    async () => {
      calls.push("probe")
      return { code: 200, data: { reuse: true } }
    },
  )
  await run(
    path,
    file,
    () => {},
    false,
    false,
    true,
    undefined,
    undefined,
    controller.signal,
  )
  assert.deepEqual(calls, ["hash", ["body", file, false, undefined]])
})
