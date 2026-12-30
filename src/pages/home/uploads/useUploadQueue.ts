import { batch, createMemo, createSignal, onCleanup } from "solid-js"
import { createStore } from "solid-js/store"
import { usePath, useRouter, useT } from "~/hooks"
import { notify, pathJoin } from "~/utils"
import { File2Upload } from "./util"
import type { Upload, UploadResumableConfig, UploadSeedOptions } from "./types"

interface Batch {
  folder: string
  uploader: { upload: Upload }
  asTask: boolean
  overwrite: boolean
  rapid: boolean
  resumable: UploadResumableConfig
  seed: UploadSeedOptions
}

export function useUploadQueue(
  enabled: () => boolean,
  options?: {
    pathname?: () => string
    onUploaded?: (folder: string) => void
  },
) {
  const { pathname } = useRouter()
  const currentPath = options?.pathname ?? pathname
  const { refresh } = usePath()
  const t = useT()
  const makeJob = (file: File, batch: Batch) => {
    const [row, update] = createStore(File2Upload(file))
    update("path", pathJoin(batch.folder, row.path))
    return {
      row,
      update,
      batch,
      file: file as File | undefined,
      hashAbort: undefined as AbortController | undefined,
    }
  }
  type Job = ReturnType<typeof makeJob>
  const [jobs, setJobs] = createSignal<Job[]>([])
  const finished = (job: Job) => ["success", "error"].includes(job.row.status)
  const failed = createMemo(() =>
    jobs().filter((job) => job.row.status === "error"),
  )
  const succeeded = createMemo(
    () => jobs().filter((job) => job.row.status === "success").length,
  )
  const done = () => succeeded() + failed().length
  const waiting: Job[] = []
  let running = 0
  let disposed = false
  let refreshTimer: number | undefined
  onCleanup(() => {
    disposed = true
    clearTimeout(refreshTimer)
  })
  const refreshFolder = (folder: string) => {
    if (disposed) return
    if (options?.onUploaded) {
      options.onUploaded(folder)
      // Some drivers generate sidecar files asynchronously.
      clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        if (!disposed) options.onUploaded!(folder)
      }, 5000)
      return
    }
    if (currentPath() !== folder || !enabled()) return
    void refresh()
    // Some drivers generate sidecar files asynchronously.
    clearTimeout(refreshTimer)
    refreshTimer = window.setTimeout(() => {
      if (currentPath() === folder && enabled()) void refresh(undefined, true)
    }, 5000)
  }
  const run = async (job: Job) => {
    const { row, update, batch, file } = job
    if (!file) return
    const hashAbort = new AbortController()
    job.hashAbort = hashAbort
    update("status", "uploading")
    try {
      const error = await batch.uploader.upload(
        row.path,
        file,
        (key, value) => update(key, value),
        batch.asTask,
        batch.overwrite,
        batch.rapid,
        batch.seed,
        undefined,
        hashAbort.signal,
        batch.resumable,
      )
      if (error) throw error
      update({ status: "success", progress: 100, speed: 0 })
      job.file = undefined
    } catch (error) {
      update({
        status: "error",
        msg: error instanceof Error ? error.message : String(error),
        speed: 0,
      })
    } finally {
      job.hashAbort = undefined
    }
  }
  const pump = () => {
    while (running < 3 && waiting.length) {
      const job = waiting.shift()!
      running++
      void run(job).finally(() => {
        running--
        pump()
        if (
          !jobs().some(
            (other) =>
              other.batch.folder === job.batch.folder && !finished(other),
          )
        )
          refreshFolder(job.batch.folder)
      })
    }
  }
  const add = async (source: File[] | Promise<File[]>, batch: Batch) => {
    try {
      const files = await source
      if (!files.length) return notify.warning(t("home.upload.no_files_drag"))
      if (disposed) return
      const added = files.map((file) => makeJob(file, batch))
      setJobs((current) => [...current, ...added])
      for (const job of added) waiting.push(job)
      pump()
    } catch (error) {
      notify.error(String(error))
    }
  }
  const retry = (job: Job) => {
    if (!job.file || job.row.status !== "error") return
    job.hashAbort = undefined
    job.update({ status: "pending", msg: "", progress: 0, speed: 0 })
    waiting.push(job)
    pump()
  }
  const skipHash = (job: Job) => {
    if (job.row.status !== "hashing") return
    job.hashAbort?.abort()
  }

  const clear = () =>
    setJobs((current) => current.filter((job) => !finished(job)))
  const clearSuccess = () =>
    setJobs((current) => current.filter((job) => job.row.status !== "success"))
  const retryFailed = () => batch(() => failed().forEach(retry))
  return {
    jobs,
    done,
    add,
    retry,
    skipHash,
    clear,
    failed,
    succeeded,
    clearSuccess,
    retryFailed,
  }
}
