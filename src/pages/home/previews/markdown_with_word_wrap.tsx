import { usePreviewFile } from "~/hooks/previewFile"
import { Markdown, MaybeLoading } from "~/components"
import { useFetchText } from "~/hooks"
import { ext } from "~/utils"

const MdPreview = () => {
  const objStore = usePreviewFile()
  const [content] = useFetchText()
  return (
    <MaybeLoading loading={content.loading}>
      <Markdown
        class="word-wrap"
        children={content()?.content}
        ext={ext(objStore.obj.name)}
        toc
      />
    </MaybeLoading>
  )
}

export default MdPreview
