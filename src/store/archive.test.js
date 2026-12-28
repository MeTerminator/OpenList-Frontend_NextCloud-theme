import assert from "node:assert/strict"
import test from "node:test"
import { isArchive, setArchiveExtensions } from "./archive.ts"

test("matches padded RAR first volumes only when supported", () => {
  setArchiveExtensions([".part1.rar"])
  for (const name of ["a.part1.rar", "a.PART01.RAR", "a.part001.rar"]) {
    assert.equal(isArchive(name), true)
  }
  assert.equal(isArchive("a.part02.rar"), false)
  setArchiveExtensions([])
  assert.equal(isArchive("a.part001.rar"), false)
})

test("uses server extensions for ordinary archives and split volumes", () => {
  setArchiveExtensions([".RAR", ".zip", ".7z.001", ".zip.001"])
  for (const name of ["a.rar", "a.ZIP", "a.7Z.001", "a.Zip.001"]) {
    assert.equal(isArchive(name), true)
  }
  for (const name of ["a.r00", "a.z01", "a.zip.002", "a.7z.001.txt"]) {
    assert.equal(isArchive(name), false)
  }
})
