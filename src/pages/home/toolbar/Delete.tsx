import { useFileActionTarget } from "~/hooks/useFileActionTarget"
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Checkbox,
  createDisclosure,
} from "@hope-ui/solid"
import { createEffect, on, createSignal, onCleanup } from "solid-js"
import { useFetch, usePath, useRouter, useT } from "~/hooks"
import { objStore, State } from "~/store"
import { encodePath, bus, fsRemove, handleRespWithNotifySuccess } from "~/utils"

export const Delete = () => {
  const t = useT()
  const { isOpen, onOpen, onClose } = createDisclosure()
  const [loading, ok] = useFetch(fsRemove)
  const { refresh } = usePath()
  const { pathname, to } = useRouter()
  const { directory, items: selectedObjs } = useFileActionTarget()
  const [followSeed, setFollowSeed] = createSignal(false)
  const handler = (name: string) => {
    if (name === "delete") {
      setFollowSeed(false)
      onOpen()
    }
  }
  createEffect(on(pathname, onClose, { defer: true }))
  bus.on("tool", handler)
  onCleanup(() => {
    bus.off("tool", handler)
  })
  return (
    <Modal
      blockScrollOnMount={false}
      opened={isOpen()}
      onClose={onClose}
      size={{
        "@initial": "xs",
        "@md": "md",
      }}
    >
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>{t("home.toolbar.delete")}</ModalHeader>
        <ModalBody>
          <p>{t("home.toolbar.delete-tips")}</p>
          <Checkbox
            mt="$2"
            checked={followSeed()}
            disabled={selectedObjs().some((obj) => obj.is_dir)}
            onChange={() => setFollowSeed(!followSeed())}
          >
            {t("home.toolbar.follow_seed")}
          </Checkbox>
        </ModalBody>
        <ModalFooter display="flex" gap="$2">
          <Button onClick={onClose} colorScheme="neutral">
            {t("global.cancel")}
          </Button>
          <Button
            colorScheme="danger"
            loading={loading()}
            onClick={async () => {
              const preview = objStore.state === State.File
              const original = pathname()
              const parent = directory()
              const resp = await ok(
                parent,
                selectedObjs().map((obj) => obj.name),
                followSeed(),
              )
              handleRespWithNotifySuccess(resp, () => {
                if (preview && original === pathname()) to(encodePath(parent))
                else if (!preview) void refresh()
                onClose()
              })
            }}
          >
            {t("global.confirm")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
