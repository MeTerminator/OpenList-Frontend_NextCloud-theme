import { useFileActionTarget } from "~/hooks/useFileActionTarget"
import { Checkbox, createDisclosure, VStack } from "@hope-ui/solid"
import { createEffect, on, createSignal, onCleanup, Show } from "solid-js"
import { ModalInput } from "~/components"
import { useFetch, usePath, useRouter, useT } from "~/hooks"
import { objStore, State } from "~/store"
import {
  encodePath,
  bus,
  fsRename,
  handleRespWithNotifySuccess,
  pathJoin,
} from "~/utils"

export const Rename = () => {
  const t = useT()
  const { isOpen, onOpen, onClose } = createDisclosure()
  const [loading, ok] = useFetch(fsRename)
  const { pathname, to } = useRouter()
  const { directory, items: selectedObjs } = useFileActionTarget()
  const { refresh } = usePath()
  const [overwrite, setOverwrite] = createSignal(false)
  const [followSeed, setFollowSeed] = createSignal(false)
  const handler = (name: string) => {
    if (name === "rename") {
      if (selectedObjs().length !== 1) {
        bus.emit("tool", "batchRename")
        return
      }
      onOpen()
      setOverwrite(false)
      setFollowSeed(false)
    }
  }
  createEffect(on(pathname, onClose, { defer: true }))
  bus.on("tool", handler)
  onCleanup(() => {
    bus.off("tool", handler)
  })
  return (
    <Show when={isOpen()}>
      <ModalInput
        title="home.toolbar.input_new_name"
        validateFilename={true}
        footerSlot={
          <VStack mr="auto" spacing="$2" alignItems="start">
            <Checkbox
              checked={overwrite()}
              onChange={() => setOverwrite(!overwrite())}
            >
              {t("home.conflict_policy.overwrite_existing")}
            </Checkbox>
            <Checkbox
              checked={followSeed()}
              disabled={selectedObjs()[0]?.is_dir}
              onChange={() => setFollowSeed(!followSeed())}
            >
              {t("home.toolbar.follow_seed")}
            </Checkbox>
          </VStack>
        }
        isRenamingFile={!selectedObjs()[0]?.is_dir}
        opened={isOpen()}
        onClose={onClose}
        defaultValue={selectedObjs()[0]?.name ?? ""}
        loading={loading()}
        onSubmit={async (name) => {
          const preview = objStore.state === State.File
          const original = pathname()
          const parent = directory()
          const resp = await ok(
            pathJoin(parent, selectedObjs()[0].name),
            name,
            overwrite(),
            followSeed(),
          )
          handleRespWithNotifySuccess(resp, () => {
            if (preview && original === pathname())
              to(encodePath(pathJoin(parent, name)))
            else if (!preview) void refresh()
            onClose()
          })
        }}
      />
    </Show>
  )
}
