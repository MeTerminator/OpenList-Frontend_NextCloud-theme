import { IconTypes } from "solid-icons"
import {
  TbExternalLink,
  TbBrowserPlus,
  TbPencil,
  TbCopy,
  TbScissors,
  TbTrash,
  TbArchive,
  TbLink,
  TbFolderPlus,
  TbFolderSymlink,
  TbFolderMinus,
  TbFiles,
  TbFilePlus,
  TbX,
  TbDownload,
  TbShare,
  TbMagnet,
  TbSeeding,
} from "solid-icons/tb"
export interface Operations {
  [key: string]: {
    icon: IconTypes
    color?: string
  }
}
export const operations: Operations = {
  open_tab: { icon: TbBrowserPlus },
  open_with: { icon: TbExternalLink },
  rename: { icon: TbPencil },
  copy: { icon: TbCopy },
  move: { icon: TbScissors },
  delete: { icon: TbTrash, color: "$danger11" },
  decompress: { icon: TbArchive },
  copy_link: { icon: TbLink },
  mkdir: { icon: TbFolderPlus },
  recursive_move: { icon: TbFolderSymlink },
  remove_empty_directory: { icon: TbFolderMinus },
  batch_rename: { icon: TbFiles },
  new_file: { icon: TbFilePlus },
  cancel_select: { icon: TbX },
  download: { icon: TbDownload },
  share: { icon: TbShare },
  offline_download_torrent: { icon: TbMagnet },
  generate_transfer_seed: { icon: TbSeeding },
}
