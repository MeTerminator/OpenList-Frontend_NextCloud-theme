import { usePreviewFile } from "~/hooks/previewFile"
import { Box } from "@hope-ui/solid"
// @ts-ignore
import * as AsciinemaPlayer from "asciinema-player"
import "asciinema-player/dist/bundle/asciinema-player.css"
import { onMount } from "solid-js"
export default function Preview() {
  const objStore = usePreviewFile()
  let d!: HTMLDivElement

  onMount(() => {
    AsciinemaPlayer.create(objStore.raw_url, d)
  })
  return <Box w="$full" ref={d} />
}
