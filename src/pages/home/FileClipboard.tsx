import {
  Button,
  Checkbox,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
} from "@hope-ui/solid"
import {
  TbChevronRight,
  TbClipboard,
  TbClipboardCheck,
  TbFile,
  TbFolder,
  TbScissors,
  TbX,
} from "solid-icons/tb"
import { useDragMove, type Transfer } from "./useDragMove"
import { workspaceHook } from "./workspaceHook"
import {
  For,
  Show,
  createMemo,
  createEffect,
  createSignal,
  on,
  onCleanup,
} from "solid-js"
import { usePath, useRouter, useT } from "~/hooks"
import { useFileActionTarget } from "~/hooks/useFileActionTarget"
import { HistoryMap, objStore, State, userCan } from "~/store"
import {
  bus,
  encodePath,
  fsCopy,
  fsMove,
  handleRespWithNotifySuccess,
  pathJoin,
  standardizePath,
} from "~/utils"

export function FileClipboard() {
  const t = useT()
  const { pathname, isShare, to } = useRouter()
  const { directory, items: selectedObjs } = useFileActionTarget()
  const { refresh } = usePath()
  const shortcuts = createMemo(() => workspaceHook()?.clipboard?.(pathname()))
  const [clip, setClip] = createSignal<Transfer>()
  const [busy, setBusy] = createSignal(false)
  const [policy, setPolicy] = createSignal("default")
  const [followSeed, setFollowSeed] = createSignal(false)
  const [destination, setDestination] = createSignal<string>()
  createEffect(on(pathname, () => setDestination(undefined)))
  const requestPaste = () => {
    if (!canPaste()) return
    setPolicy("default")
    setFollowSeed(false)
    setDestination(pathname())
  }
  const dismiss = () => {
    if (!busy()) setDestination(undefined)
  }
  let mounted = true
  const available = () =>
    !isShare() &&
    objStore.state === State.Folder &&
    !objStore.err &&
    !!objStore.write
  const snapshot = (mode: Transfer["mode"]): Transfer => ({
    mode,
    source: standardizePath(directory()),
    items: selectedObjs().map((o) => ({ name: o.name, directory: o.is_dir })),
  })
  const stage = (mode: Transfer["mode"]) => {
    if (
      (!available() && (isShare() || objStore.state !== State.File)) ||
      busy() ||
      !userCan(mode) ||
      !selectedObjs().length
    )
      return false
    setClip(snapshot(mode))
    setPolicy("default")
    setFollowSeed(false)
    return true
  }
  const invalidTarget = (entry: Transfer, target: string) =>
    entry.source === standardizePath(target) ||
    entry.items.some((o) => {
      const child = pathJoin(entry.source, o.name)
      return o.directory && (target === child || target.startsWith(child + "/"))
    })
  const canPaste = (target = pathname()) => {
    const entry = clip()
    return (
      entry &&
      available() &&
      userCan(entry.mode) &&
      !busy() &&
      !invalidTarget(entry, target)
    )
  }
  const quickCopy = () => {
    const action = shortcuts()
    if (!action || !available() || destination() || !stage("copy")) return
    if (!canPaste(action.target)) return
    setPolicy(action.policy ?? "default")
    setDestination(action.target)
  }
  const paste = async () => {
    const entry = clip()
    const target = destination()
    if (!entry || !target || !canPaste(target)) return
    if (
      target !== pathname() &&
      !(
        entry.mode === "copy" &&
        entry.source === standardizePath(pathname()) &&
        target === shortcuts()?.target
      )
    )
      return
    return transfer(entry, target, { conflict: policy(), follow: followSeed() })
  }
  const transfer = async (
    entry: Transfer,
    target: string,
    pasteOptions?: { conflict: string; follow: boolean },
  ) => {
    const { conflict = "default", follow = false } = pasteOptions ?? {}
    const names = entry.items.map((o) => o.name)
    const args = [
      entry.source,
      target,
      names,
      conflict === "overwrite",
      conflict === "skip",
    ] as const
    setBusy(true)
    try {
      const result =
        entry.mode === "move"
          ? await fsMove(...args, follow)
          : await fsCopy(...args, conflict === "merge", follow)
      handleRespWithNotifySuccess(result, () => {
        // An inactive tab or browser history entry may reference either directory.
        const directories = [target, entry.source].map((p) => encodePath(p))
        for (const key of HistoryMap.keys()) {
          if (directories.includes(standardizePath(key.split("?")[0])))
            HistoryMap.delete(key)
        }
        setDestination(undefined)
        bus.emit("tree-refresh", [target, entry.source])
        if (pasteOptions && entry.mode === "move") setClip(undefined)
        if (
          mounted &&
          [target, entry.source].includes(standardizePath(pathname()))
        )
          void refresh(undefined, true)
      })
    } finally {
      setBusy(false)
    }
  }
  useDragMove({
    enabled: () => available() && userCan("move") && !busy() && !destination(),
    snapshot: () => snapshot("move"),
    invalidTarget,
    move: (entry, target) => void transfer(entry, target),
  })
  const onTool = (name: string) => {
    if (name === "move" || name === "copy") stage(name)
  }
  const shortcut = (e: KeyboardEvent) => {
    if (
      !(e.ctrlKey || e.metaKey) ||
      e.shiftKey ||
      e.altKey ||
      e.defaultPrevented ||
      e.isComposing ||
      !available()
    )
      return
    if (
      (e.target as HTMLElement)?.closest?.(
        'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="textbox"]',
      ) ||
      document.querySelector('[role="dialog"]') ||
      window.getSelection()?.toString()
    )
      return
    const key = e.key.toLowerCase()
    if (key === "v" && canPaste()) {
      e.preventDefault()
      requestPaste()
    }
    if ((key === "c" || key === "x") && stage(key === "c" ? "copy" : "move"))
      e.preventDefault()
  }
  bus.on("tool", onTool)
  document.addEventListener("keydown", shortcut)
  onCleanup(() => {
    mounted = false
    bus.off("tool", onTool)
    document.removeEventListener("keydown", shortcut)
  })
  return (
    <>
      <Show when={shortcuts()}>
        {(actions) => (
          <div class="storage-shortcuts">
            <nav id="met-data-footer-nav" aria-label="MeT-Data">
              <For each={actions().links}>
                {(link) => (
                  <button
                    type="button"
                    class="drive-action"
                    aria-current={link.active ? "page" : undefined}
                    onClick={() => !link.active && to(encodePath(link.path))}
                  >
                    {link.label}
                  </button>
                )}
              </For>
            </nav>
            <Show
              when={available() && userCan("copy") && selectedObjs().length > 0}
            >
              <button
                id="met-data-copy-button"
                class="drive-action primary"
                type="button"
                disabled={busy()}
                onClick={quickCopy}
              >
                <TbClipboard />
                {actions().copyLabel(selectedObjs().length)}
              </button>
            </Show>
          </div>
        )}
      </Show>
      <Show when={clip()}>
        {(entry) => (
          <section
            class="file-clipboard"
            aria-label={t("home.workspace.clipboard")}
          >
            <div class="clipboard-summary" role="status">
              {entry().mode === "move" ? <TbScissors /> : <TbClipboard />}
              <span>
                {t(
                  entry().mode === "move"
                    ? "home.workspace.cut_items"
                    : "home.workspace.copied_items",
                  { count: entry().items.length },
                )}
              </span>
              <small title={entry().source}>{entry().source}</small>
            </div>
            <div class="clipboard-controls">
              <Modal opened={!!destination()} onClose={dismiss}>
                <ModalOverlay />
                <ModalContent>
                  <ModalHeader>{t("home.workspace.paste_options")}</ModalHeader>
                  <ModalBody display="grid" gap="$3">
                    <p style={{ "overflow-wrap": "anywhere" }}>
                      {t("home.workspace.paste_destination", {
                        count: entry().items.length,
                      })}{" "}
                      <strong>{destination()}</strong>
                    </p>
                    <details class="paste-file-list">
                      <summary>
                        <TbChevronRight aria-hidden="true" />
                        {t("home.workspace.paste_file_list")}
                      </summary>
                      <ul>
                        <For each={entry().items}>
                          {(item) => (
                            <li>
                              {item.directory ? (
                                <TbFolder aria-hidden="true" />
                              ) : (
                                <TbFile aria-hidden="true" />
                              )}
                              <span>{item.name}</span>
                            </li>
                          )}
                        </For>
                      </ul>
                    </details>
                    <For
                      each={[
                        ["overwrite", "overwrite_existing"],
                        ["skip", "skip_existing"],
                        ["merge", "merge"],
                      ]}
                    >
                      {([value, key]) => (
                        <Checkbox
                          checked={policy() === value}
                          disabled={
                            busy() ||
                            (value === "merge" && entry().mode === "move")
                          }
                          onChange={(e) =>
                            setPolicy(
                              e.currentTarget.checked ? value : "default",
                            )
                          }
                        >
                          {t("home.conflict_policy." + key)}
                        </Checkbox>
                      )}
                    </For>
                    <Checkbox
                      disabled={
                        busy() || entry().items.some((o) => o.directory)
                      }
                      checked={followSeed()}
                      onChange={(e) => setFollowSeed(e.currentTarget.checked)}
                    >
                      {t("home.toolbar.follow_seed")}
                    </Checkbox>
                  </ModalBody>
                  <ModalFooter gap="$2">
                    <Button
                      disabled={busy()}
                      colorScheme="neutral"
                      onClick={dismiss}
                    >
                      {t("global.cancel")}
                    </Button>
                    <Button loading={busy()} onClick={paste}>
                      {t("global.confirm")}
                    </Button>
                  </ModalFooter>
                </ModalContent>
              </Modal>
              <button
                class="drive-action primary"
                disabled={!canPaste()}
                onClick={requestPaste}
              >
                <TbClipboardCheck />
                {t("home.workspace.paste")}
              </button>
              <button
                class="clipboard-clear"
                disabled={busy()}
                aria-label={t("home.workspace.clear_clipboard")}
                onClick={() => setClip(undefined)}
              >
                <TbX />
              </button>
            </div>
          </section>
        )}
      </Show>
    </>
  )
}
