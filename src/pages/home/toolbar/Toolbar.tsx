import { Portal } from "solid-js/web"
import { Center } from "./Center"
import { Delete } from "./Delete"
import { Rename } from "./Rename"
import { NewFile } from "./NewFile"
import { Mkdir } from "./Mkdir"
import { RecursiveMove } from "./RecursiveMove"
import { RemoveEmptyDirectory } from "./RemoveEmptyDirectory"
import { BatchRename } from "./BatchRename"
import {
  OfflineDownloadEnhanced,
  TransferSeedGenerator,
} from "./OfflineDownloadEnhanced"
import { PackageDownloadModal } from "./Download"
import { LocalSettings } from "./LocalSettings"
import { Decompress } from "./Decompress"
import { Share } from "./Share"

export const Modal = () => {
  return (
    <>
      <Rename />
      <Delete />
      <Decompress />
      <NewFile />
      <Mkdir />
      <Share />
      <RecursiveMove />
      <RemoveEmptyDirectory />
      <BatchRename />
      <OfflineDownloadEnhanced />
      <TransferSeedGenerator />
      <PackageDownloadModal />
      <LocalSettings />
    </>
  )
}

export const Toolbar = () => {
  return (
    <Portal>
      <Center />
      <Modal />
    </Portal>
  )
}
