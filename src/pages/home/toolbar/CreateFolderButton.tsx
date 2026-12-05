import { Button } from "@hope-ui/solid"
import { FolderTreeHandler } from "~/components"
import { useT } from "~/hooks"
import { userCan } from "~/store"
import { TbFolderPlus } from "solid-icons/tb"

export const CreateFolderButton = (props: { handler?: FolderTreeHandler }) => {
  if (!userCan("write_content")) {
    return null
  }
  const t = useT()
  return (
    <Button
      leftIcon={<TbFolderPlus />}
      size="sm"
      onClick={() => props.handler?.startCreateFolder()}
    >
      {t("home.toolbar.mkdir")}
    </Button>
  )
}
