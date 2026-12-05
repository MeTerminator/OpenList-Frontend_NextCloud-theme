import { usePreviewFile } from "~/hooks/previewFile"
import { Heading, Image, Text, VStack } from "@hope-ui/solid"
import { JSXElement } from "solid-js"
import { useT } from "~/hooks"
import { formatDate, getFileSize } from "~/utils"
import { FileGlyph } from "../folder/FileGlyph"

export const FileInfo = (props: { children: JSXElement }) => {
  const objStore = usePreviewFile()
  const t = useT()
  return (
    <VStack class="fileinfo" py="$6" spacing="$6" w="$full">
      <Image
        boxSize="$20"
        fallback={<FileGlyph obj={objStore.obj} size={80} />}
        src={objStore.obj.thumb}
      />
      <VStack spacing="$2">
        <Heading
          size="lg"
          css={{
            wordBreak: "break-all",
          }}
        >
          {objStore.obj.name}
        </Heading>
        <Text color="$neutral10" size="sm">
          {[
            getFileSize(objStore.obj.size),
            formatDate(objStore.obj.modified),
            t(`drivers.drivers.${objStore.provider}`),
          ].join("  ·  ")}
        </Text>
      </VStack>
      <VStack spacing="$2">{props.children}</VStack>
    </VStack>
  )
}
