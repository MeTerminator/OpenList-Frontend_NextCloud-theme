const CACHE_STORAGE_KEY = "openlist_upload_sha256_cache_v1"

export interface HashCacheStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface HashCache {
  get(key: string): string | undefined
  set(key: string, sha256: string): void
  delete(key: string): void
  clear(): void
}

export function buildFileHashCacheKey(
  file: { name: string; size: number; lastModified: number },
  fingerprint: string,
): string {
  return `${file.name}|${file.size}|${file.lastModified}|${fingerprint}`
}

export function createHashCache(
  storage?: HashCacheStorage | null,
  maxEntries = 200,
): HashCache {
  const entries = new Map<string, string>()

  const load = () => {
    if (!storage) return
    try {
      const raw = storage.getItem(CACHE_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (
            Array.isArray(item) &&
            typeof item[0] === "string" &&
            typeof item[1] === "string"
          ) {
            entries.set(item[0], item[1])
          }
        }
      }
    } catch {
      // Ignore malformed or inaccessible storage entries.
    }
  }

  const persist = () => {
    if (!storage) return
    try {
      storage.setItem(
        CACHE_STORAGE_KEY,
        JSON.stringify(Array.from(entries.entries())),
      )
    } catch {
      // Ignore quota exceeded or privacy-mode storage errors.
    }
  }

  const trim = () => {
    while (entries.size > maxEntries) {
      const oldest = entries.keys().next().value
      if (oldest === undefined) break
      entries.delete(oldest)
    }
  }

  load()

  return {
    get(key: string) {
      const value = entries.get(key)
      if (value === undefined) return undefined
      entries.delete(key)
      entries.set(key, value)
      persist()
      return value
    },
    set(key: string, sha256: string) {
      entries.delete(key)
      entries.set(key, sha256)
      trim()
      persist()
    },
    delete(key: string) {
      if (entries.delete(key)) {
        persist()
      }
    },
    clear() {
      entries.clear()
      persist()
    },
  }
}

export const fileHashCache = createHashCache(
  typeof localStorage !== "undefined" ? localStorage : null,
)
