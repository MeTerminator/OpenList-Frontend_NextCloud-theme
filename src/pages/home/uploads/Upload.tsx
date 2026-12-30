import { Transition } from "solid-transition-group"
import {
  VStack,
  HStack,
  Checkbox,
  Text,
  Badge,
  Progress,
  ProgressIndicator,
  Button,
  Box,
  Stack,
  SimpleGrid,
  Divider,
  Input,
} from "@hope-ui/solid"
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  Show,
  onCleanup,
} from "solid-js"
import { useRouter, useT } from "~/hooks"
import { getMainColor, uploadConfig, setUploadConfig } from "~/store"
import {
  RiDocumentFolderUploadFill,
  RiDocumentFileUploadFill,
} from "solid-icons/ri"
import { bus, getFileSize } from "~/utils"
import {
  TbFolder,
  TbCloudUpload,
  TbMinus,
  TbChevronUp,
  TbX,
  TbList,
  TbAdjustmentsHorizontal,
} from "solid-icons/tb"
import { useUploadDrop } from "./useUploadDrop"
import "./upload.css"
import { useUploadQueue } from "./useUploadQueue"
import { UploadFileProps, StatusBadge, ResumableUploadMode } from "./types"
import { SelectWrapper } from "~/components"
import { getUploads } from "./uploads"
import { SeedFormat, SeedHashAlgorithm, SeedHashMatrix } from "~/types"

// Reduced motion can leave no animationend event to finish the transition.
function finishTransition(element: Element, done: () => void) {
  const animations = element
    .getAnimations()
    .map((animation) => animation.finished)
  void Promise.allSettled(animations).then(done)
}

const UploadFile = (
  props: UploadFileProps & {
    onRetry?: () => void
    onDirectUpload?: () => void
  },
) => {
  const t = useT()
  return (
    <VStack
      w="$full"
      spacing="$1"
      rounded="$lg"
      border="1px solid $neutral7"
      alignItems="start"
      p="$2"
      _hover={{
        border: `1px solid ${getMainColor()}`,
      }}
    >
      <Text
        css={{
          wordBreak: "break-all",
        }}
      >
        {props.path}
      </Text>
      <HStack spacing="$2" w="$full" justifyContent="space-between">
        <HStack spacing="$2">
          <Badge colorScheme={StatusBadge[props.status]}>
            {t(`home.upload.${props.status}`)}
          </Badge>
          <Show when={props.speed > 0}>
            <Text>{getFileSize(props.speed)}/s</Text>
          </Show>
          <Show
            when={props.status === "uploading" || props.status === "hashing"}
          >
            <Text>{Math.round(props.progress)}%</Text>
          </Show>
        </HStack>
        <HStack spacing="$2">
          <Show when={props.status === "hashing" && props.onDirectUpload}>
            <Button
              compact
              size="xs"
              colorScheme="accent"
              onClick={() => props.onDirectUpload?.()}
            >
              {t("home.upload.direct_upload")}
            </Button>
          </Show>
          <Show when={props.status === "error" && props.onRetry}>
            <Button
              compact
              size="xs"
              colorScheme="accent"
              onClick={() => props.onRetry?.()}
            >
              {t("home.upload.retry")}
            </Button>
          </Show>
          <Text color="$neutral11">{getFileSize(props.size)}</Text>
        </HStack>
      </HStack>
      <Progress
        w="$full"
        trackColor="$info3"
        rounded="$full"
        value={props.progress}
        size="sm"
      >
        <ProgressIndicator color={getMainColor()} rounded="$md" />
      </Progress>
      <Show when={props.msg}>
        <Text color="$danger10">{props.msg}</Text>
      </Show>
    </VStack>
  )
}

export type UploadHandle = {
  open: (folder?: string) => void
  toggle: () => void
  submitFiles: (files: File[] | Promise<File[]>, folder: string) => void
  isOpen: () => boolean
}

const Upload = (props: {
  enabled?: boolean
  folder?: () => string
  onUploaded?: (folder: string) => void
  onStatusChange?: (info: {
    total: number
    active: number
    done: number
    open: boolean
  }) => void
  register?: (handle: UploadHandle) => void
  disableGlobalDrop?: boolean
}) => {
  const t = useT()
  const { pathname } = useRouter()
  const enabled = () => props.enabled ?? true
  const [folderOverride, setFolderOverride] = createSignal<string | undefined>()
  const targetFolder = () => folderOverride() ?? props.folder?.() ?? pathname()
  createEffect(
    on(
      () => props.folder?.(),
      () => setFolderOverride(undefined),
    ),
  )
  const destination = () =>
    targetFolder() === "/" ? t("home.workspace.all_files") : targetFolder()
  const [open, setOpen] = createSignal(props.enabled === undefined)
  const [collapsed, setCollapsed] = createSignal(false)
  const [options, setOptions] = createSignal(false)
  const showList = () => {
    setOpen(true)
    setCollapsed(false)
    setOptions(false)
  }
  const tool = (name: string) => {
    if (name === "upload" && enabled()) showList()
  }
  bus.on("tool", tool)
  onCleanup(() => bus.off("tool", tool))
  const [sidecars, setSidecars] = createSignal<SeedFormat[]>([])
  const [seedPieceSize, setSeedPieceSize] = createSignal(10 * 1024 * 1024)
  const [seedMatrix, setSeedMatrix] = createSignal<SeedHashMatrix>({
    md5: { whole: false, pieces: false },
    sha1: { whole: false, pieces: false },
    sha256: { whole: false, pieces: false },
  })
  let fileInput!: HTMLInputElement
  let folderInput!: HTMLInputElement
  const uploaders = createMemo(getUploads)
  const [method, setMethod] = createSignal("")
  const curUploader = () =>
    uploaders().find((u) => u.name === method()) ?? uploaders()[0]
  // multipart sessions are synchronous pipelines with their own progress and
  // retry semantics; "add as task" does not apply to them
  const effectiveUploader = () =>
    sidecars().length
      ? uploaders().find((uploader) => uploader.name === "Stream")!
      : curUploader()
  const asTaskUnsupported = () =>
    sidecars().length > 0 || effectiveUploader()?.name === "Multipart"
  const resumableUnsupported = () =>
    sidecars().length > 0 || effectiveUploader()?.name === "HTTP Direct"
  const effectiveSeedMatrix = (): SeedHashMatrix => ({
    md5: sidecars().includes("cas")
      ? { whole: true, pieces: true }
      : seedMatrix().md5,
    sha1: sidecars().includes("torrent")
      ? { whole: true, pieces: true }
      : seedMatrix().sha1,
    sha256: seedMatrix().sha256,
  })
  const toggleSidecar = (format: SeedFormat, checked: boolean) => {
    setSidecars((current) =>
      checked
        ? Array.from(new Set([...current, format]))
        : current.filter((item) => item !== format),
    )
    if (format === "cas" && checked) setSeedPieceSize(10 * 1024 * 1024)
  }
  const setSeedHash = (
    algorithm: SeedHashAlgorithm,
    scope: "whole" | "pieces",
    checked: boolean,
  ) => {
    setSeedMatrix((current) => ({
      ...current,
      [algorithm]: { ...current[algorithm], [scope]: checked },
    }))
  }
  const snapshot = () => ({
    folder: targetFolder(),
    uploader: effectiveUploader(),
    asTask: !asTaskUnsupported() && uploadConfig.asTask,
    overwrite: uploadConfig.overwrite,
    rapid: uploadConfig.rapid,
    resumable: {
      enabled: !resumableUnsupported() && uploadConfig.resumable,
      mode: uploadConfig.resumableMode,
      chunkSizeMB: Math.min(
        1024,
        Math.max(
          1,
          Math.floor(Number(uploadConfig.resumableChunkSizeMB) || 20),
        ),
      ),
      verifyHash: uploadConfig.resumableVerifyHash,
    },
    seed: {
      formats: sidecars(),
      hash_matrix: effectiveSeedMatrix(),
      piece_size: seedPieceSize(),
    },
  })
  const {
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
  } = useUploadQueue(enabled, {
    pathname: targetFolder,
    onUploaded: props.onUploaded,
  })
  const submit = (files: File[] | Promise<File[]>) => {
    if (!enabled()) return
    showList()
    void add(files, snapshot())
  }
  const submitFiles = (files: File[] | Promise<File[]>, folder: string) => {
    setFolderOverride(folder)
    showList()
    void add(files, { ...snapshot(), folder })
  }
  props.register?.({
    open: (folder) => {
      if (folder !== undefined) setFolderOverride(folder)
      showList()
    },
    toggle: () => {
      if (open() && !collapsed()) {
        setOpen(false)
      } else {
        showList()
      }
    },
    submitFiles,
    isOpen: open,
  })
  createEffect(() => {
    props.onStatusChange?.({
      total: jobs().length,
      active: jobs().length - done(),
      done: done(),
      open: open(),
    })
  })
  const drag = useUploadDrop(
    () => !props.disableGlobalDrop && enabled(),
    submit,
  )
  const pick = (event: Event & { currentTarget: HTMLInputElement }) => {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ""
    if (files.length) submit(files)
  }
  const UploadOptions = () => (
    <VStack spacing="$4" alignItems="stretch">
      <SelectWrapper
        value={effectiveUploader().name}
        onChange={setMethod}
        options={(sidecars().length ? [effectiveUploader()] : uploaders()).map(
          (u) => ({
            label: u.name,
            value: u.name,
          }),
        )}
      />
      <Stack
        spacing={{ "@initial": "$2", "@md": "$4" }}
        direction={{ "@initial": "column", "@md": "row" }}
        flexWrap="wrap"
      >
        <Checkbox
          checked={!asTaskUnsupported() && uploadConfig.asTask}
          disabled={asTaskUnsupported()}
          onChange={() => {
            setUploadConfig({ asTask: !uploadConfig.asTask })
          }}
        >
          {t("home.upload.add_as_task")}
        </Checkbox>
        <Checkbox
          checked={uploadConfig.overwrite}
          onChange={() => {
            setUploadConfig({
              overwrite: !uploadConfig.overwrite,
            })
          }}
        >
          {t("home.conflict_policy.overwrite_existing")}
        </Checkbox>
        <Checkbox
          checked={uploadConfig.rapid}
          onChange={() => {
            setUploadConfig({ rapid: !uploadConfig.rapid })
          }}
        >
          {t("home.upload.try_rapid")}
        </Checkbox>
      </Stack>
      <Divider w="$full" />
      <VStack w="$full" alignItems="stretch" spacing="$2">
        <Text fontSize="$sm" fontWeight="$semibold">
          {t("home.upload.resumable_settings")}
        </Text>
        <Checkbox
          checked={!resumableUnsupported() && uploadConfig.resumable}
          disabled={resumableUnsupported()}
          onChange={() => {
            setUploadConfig({ resumable: !uploadConfig.resumable })
          }}
        >
          {t("home.upload.resumable_enable")}
        </Checkbox>
        <Show when={!resumableUnsupported() && uploadConfig.resumable}>
          <SelectWrapper
            value={uploadConfig.resumableMode}
            onChange={(value) =>
              setUploadConfig({
                resumableMode: value as ResumableUploadMode,
              })
            }
            options={[
              {
                label: t("home.upload.resumable_mode_append"),
                value: "append",
              },
              {
                label: t("home.upload.resumable_mode_session"),
                value: "session",
              },
            ]}
          />
          <Show when={uploadConfig.resumableMode === "session"}>
            <HStack spacing="$2" alignItems="center">
              <Text fontSize="$sm" css={{ whiteSpace: "nowrap" }}>
                {t("home.upload.resumable_chunk_size")}
              </Text>
              <Input
                type="number"
                size="sm"
                w="$24"
                min={1}
                max={1024}
                value={String(uploadConfig.resumableChunkSizeMB)}
                onInput={(e) => {
                  const raw = Math.floor(Number(e.currentTarget.value))
                  if (!Number.isFinite(raw)) return
                  setUploadConfig({
                    resumableChunkSizeMB: Math.min(1024, Math.max(1, raw)),
                  })
                }}
              />
              <Text fontSize="$sm" color="$neutral10">
                MiB
              </Text>
            </HStack>
          </Show>
          <Checkbox
            checked={uploadConfig.resumableVerifyHash}
            onChange={() => {
              setUploadConfig({
                resumableVerifyHash: !uploadConfig.resumableVerifyHash,
              })
            }}
          >
            {t("home.upload.resumable_verify_hash")}
          </Checkbox>
          <Text fontSize="$xs" color="$neutral10">
            {t("home.upload.resumable_verify_hash_hint")}
          </Text>
        </Show>
      </VStack>
      <Divider w="$full" />
      <VStack w="$full" alignItems="stretch" spacing="$2">
        <Text fontSize="$sm" fontWeight="$semibold">
          {t("home.upload.sidecars")}
        </Text>
        <HStack spacing="$4" flexWrap="wrap">
          <For each={["torrent", "cas", "oss"] as SeedFormat[]}>
            {(format) => (
              <Checkbox
                checked={sidecars().includes(format)}
                onChange={(event) =>
                  toggleSidecar(format, event.currentTarget.checked)
                }
              >
                {format.toUpperCase()}
              </Checkbox>
            )}
          </For>
        </HStack>
        <Text fontSize="$xs" color="$neutral10">
          {t("home.upload.sidecars_hint")}
        </Text>
        <Show when={sidecars().length > 0}>
          <SimpleGrid columns={{ "@initial": 1, "@md": 3 }} gap="$2">
            <For each={["md5", "sha1", "sha256"] as SeedHashAlgorithm[]}>
              {(algorithm) => {
                const forced = () =>
                  (algorithm === "sha1" && sidecars().includes("torrent")) ||
                  (algorithm === "md5" && sidecars().includes("cas"))
                return (
                  <VStack
                    alignItems="flex-start"
                    spacing="$1"
                    border="1px solid $neutral7"
                    borderRadius="$md"
                    p="$2"
                  >
                    <Text fontSize="$sm" fontWeight="$semibold">
                      {algorithm.toUpperCase()}
                    </Text>
                    <Checkbox
                      checked={effectiveSeedMatrix()[algorithm].whole}
                      disabled={forced()}
                      onChange={(event) =>
                        setSeedHash(
                          algorithm,
                          "whole",
                          event.currentTarget.checked,
                        )
                      }
                    >
                      {t("home.transfer_seed.whole")}
                    </Checkbox>
                    <Checkbox
                      checked={effectiveSeedMatrix()[algorithm].pieces}
                      disabled={forced()}
                      onChange={(event) =>
                        setSeedHash(
                          algorithm,
                          "pieces",
                          event.currentTarget.checked,
                        )
                      }
                    >
                      {t("home.transfer_seed.pieces")}
                    </Checkbox>
                  </VStack>
                )
              }}
            </For>
          </SimpleGrid>
          <Box maxW="$48">
            <Text fontSize="$sm" mb="$1">
              {t("home.transfer_seed.piece_size")}
            </Text>
            <SelectWrapper
              value={seedPieceSize().toString()}
              onChange={(value) => setSeedPieceSize(Number(value))}
              options={(sidecars().includes("cas")
                ? [10]
                : [1, 2, 4, 8, 10, 16]
              ).map((size) => ({
                value: String(size * 1024 * 1024),
                label: `${size} MiB`,
              }))}
            />
          </Box>
        </Show>
      </VStack>
    </VStack>
  )
  const expanded = () => drag() || !collapsed()
  return (
    <Transition
      name="upload-pop"
      onEnter={finishTransition}
      onExit={finishTransition}
    >
      <Show when={open() || drag()}>
        <section
          class="upload-window"
          classList={{ "is-dropping": drag() }}
          aria-label={t("home.toolbar.upload")}
        >
          <header>
            <button
              class="upload-caption"
              aria-expanded={expanded()}
              onClick={() => setCollapsed(!collapsed())}
            >
              <TbCloudUpload size={22} />
              {t("home.toolbar.upload")}
              <Show when={jobs().length}>
                <small>
                  {done()} / {jobs().length}
                </small>
              </Show>
            </button>
            <button
              aria-label={t(
                collapsed()
                  ? "home.workspace.upload_expand"
                  : "home.workspace.upload_minimize",
              )}
              onClick={() => setCollapsed(!collapsed())}
            >
              <Show when={collapsed()} fallback={<TbMinus />}>
                <TbChevronUp />
              </Show>
            </button>
            <button
              aria-label={t("global.close")}
              onClick={() => setOpen(false)}
            >
              <TbX />
            </button>
          </header>
          <div
            class="upload-fold"
            classList={{ expanded: expanded() }}
            inert={!expanded()}
          >
            <div class="upload-content">
              <Show
                when={!drag()}
                fallback={
                  <div role="status" class="upload-drop">
                    <TbCloudUpload size={42} />
                    <strong>{t("home.workspace.upload_release")}</strong>
                    <span>{destination()}</span>
                  </div>
                }
              >
                <div class="upload-switch">
                  <button
                    aria-pressed={!options()}
                    onClick={() => setOptions(false)}
                  >
                    <TbList />
                    {t("home.workspace.upload_list")}
                  </button>
                  <button
                    aria-pressed={options()}
                    onClick={() => setOptions(true)}
                  >
                    <TbAdjustmentsHorizontal />
                    {t("home.workspace.upload_options")}
                  </button>
                </div>
                <div
                  class="upload-body"
                  classList={{ "show-options": options() }}
                >
                  <Show when={!options()} fallback={<UploadOptions />}>
                    <Show
                      when={enabled()}
                      fallback={<p>{t("home.workspace.upload_unavailable")}</p>}
                    >
                      <input
                        type="file"
                        hidden
                        multiple
                        ref={fileInput}
                        onChange={pick}
                      />
                      <input
                        type="file"
                        hidden
                        multiple
                        ref={(el) => {
                          folderInput = el
                          el.setAttribute("webkitdirectory", "")
                        }}
                        onChange={pick}
                      />
                      <div class="upload-pickers">
                        <button onClick={() => fileInput.click()}>
                          <RiDocumentFileUploadFill />
                          {t("home.upload.upload_files")}
                        </button>
                        <button onClick={() => folderInput.click()}>
                          <RiDocumentFolderUploadFill />
                          {t("home.upload.upload_folder")}
                        </button>
                      </div>
                      <p class="upload-target" title={targetFolder()}>
                        <TbFolder /> <span>{destination()}</span>
                      </p>
                    </Show>
                    <Show
                      when={jobs().length}
                      fallback={
                        <Show when={enabled()}>
                          <div class="upload-drop">
                            <TbCloudUpload size={34} />
                            {t("home.workspace.upload_anywhere")}
                          </div>
                        </Show>
                      }
                    >
                      <VStack spacing="$2" w="$full">
                        <For each={jobs()}>
                          {(job) => (
                            <UploadFile
                              {...job.row}
                              onRetry={() => retry(job)}
                              onDirectUpload={() => skipHash(job)}
                            />
                          )}
                        </For>
                      </VStack>
                    </Show>
                  </Show>
                </div>
                <Show when={!options() && jobs().length > 0}>
                  <footer class="upload-actions">
                    <button disabled={!done()} onClick={clear}>
                      {t("global.clear")}
                    </button>
                    <button disabled={!succeeded()} onClick={clearSuccess}>
                      {t("home.workspace.upload_clear_success")}
                    </button>
                    <button disabled={!failed().length} onClick={retryFailed}>
                      {t("home.workspace.upload_retry_failed")}
                    </button>
                  </footer>
                </Show>
              </Show>
            </div>
          </div>
        </section>
      </Show>
    </Transition>
  )
}
export default Upload
