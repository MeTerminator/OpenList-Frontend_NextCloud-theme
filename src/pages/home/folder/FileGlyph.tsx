import { Show } from "solid-js"
import { Dynamic } from "solid-js/web"
import {
  TbArchive,
  TbBraces,
  TbFileText,
  TbMusic,
  TbPhoto,
  TbPlayerPlayFilled,
  TbPresentation,
  TbTable,
} from "solid-icons/tb"
import { Obj, ObjType } from "~/types"
import { isArchive } from "~/store/archive"
import { ext } from "~/utils"

const artwork = (obj: Obj) => {
  const extension = ext(obj.name).toLowerCase()
  if (extension === "pdf") return { color: "#d74c45", mark: TbFileText }
  if (["xls", "xlsx", "ods", "csv"].includes(extension))
    return { color: "#328965", mark: TbTable }
  if (["ppt", "pptx", "odp"].includes(extension))
    return { color: "#ce7131", mark: TbPresentation }
  if (
    ["json", "js", "ts", "css", "html", "xml", "py", "go"].includes(extension)
  )
    return { color: "#597c94", mark: TbBraces }
  if (isArchive(obj.name)) return { color: "#937747", mark: TbArchive }
  switch (obj.type) {
    case ObjType.IMAGE:
      return { color: "#309880", mark: TbPhoto }
    case ObjType.AUDIO:
      return { color: "#915cb4", mark: TbMusic }
    case ObjType.VIDEO:
      return { color: "#6669b1", mark: TbPlayerPlayFilled }
    default:
      return { color: "#488cb8", mark: TbFileText }
  }
}

export const FileGlyph = (props: { obj: Obj; size?: number }) => (
  <svg
    class="drive-glyph"
    aria-hidden="true"
    width={props.size ?? 36}
    height={props.size ?? 36}
    viewBox="0 0 40 40"
  >
    <Show
      when={props.obj.is_dir}
      fallback={
        <g>
          <path
            fill={artwork(props.obj).color}
            d="M10 2h14l8 8v25a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Z"
          />
          <path fill="white" opacity=".45" d="M24 2v6a2 2 0 0 0 2 2h6Z" />
          <svg
            x="11"
            y="15"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            color="white"
          >
            <Dynamic component={artwork(props.obj).mark} size={24} />
          </svg>
        </g>
      }
    >
      <path
        fill="var(--folder-back, #1677d2)"
        d="M3 10a3 3 0 0 1 3-3h10l4 4h14a3 3 0 0 1 3 3v15H3Z"
      />
      <path
        fill="var(--folder-front, #1890ff)"
        d="M3 14h34v16a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z"
      />
    </Show>
  </svg>
)
