import assert from "node:assert/strict"
import test from "node:test"
import { defaultListSort, nextListSort, sortedList } from "./list_sort.ts"

test("name cycles from ascending to descending to original and back", () => {
  const asc = defaultListSort("asc")
  const desc = nextListSort(asc, "name")
  const original = nextListSort(desc, "name")
  assert.deepEqual(asc, { orderBy: "name", reverse: false })
  assert.deepEqual(desc, defaultListSort("desc"))
  assert.deepEqual(original, defaultListSort("original"))
  assert.deepEqual(nextListSort(original, "name"), asc)
  assert.deepEqual(nextListSort(desc, "name", false), asc)
})

test("both directions group folders first and compare numbers naturally", () => {
  const items = [
    { name: "a10.zip", is_dir: false },
    { name: "Z2", is_dir: true },
    { name: "A2.zip", is_dir: false, selected: true },
    { name: "z10", is_dir: true },
  ]
  const names = (mode) =>
    sortedList(items, defaultListSort(mode)).map((item) => item.name)
  assert.deepEqual(names("asc"), ["Z2", "z10", "A2.zip", "a10.zip"])
  assert.deepEqual(names("desc"), ["z10", "Z2", "a10.zip", "A2.zip"])
  assert.deepEqual(names("original"), ["a10.zip", "Z2", "A2.zip", "z10"])
  assert.equal(sortedList(items, defaultListSort("asc"))[2], items[2])
})
