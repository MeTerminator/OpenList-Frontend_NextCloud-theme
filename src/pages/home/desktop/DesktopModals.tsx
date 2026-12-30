import {
  Badge,
  Button,
  Checkbox,
  HStack,
  Icon,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Text,
  Textarea,
  VStack,
} from "@hope-ui/solid"
import { BsSearch } from "solid-icons/bs"
import { TbChevronRight, TbFile, TbFolder, TbRefresh } from "solid-icons/tb"
import { For, Match, Show, Switch, createEffect, createSignal } from "solid-js"
import { createStore } from "solid-js/store"
import {
  FullLoading,
  ModalInput,
  Paginator,
  SelectOptions,
  SelectWrapper,
} from "~/components"
import { useFetch, useT, useUtil } from "~/hooks"
import { getMainColor, getSetting, me, password, userCan } from "~/store"
import {
  ExtractFolder,
  OrderBy,
  OrderDirection,
  type PResp,
  type SearchNode,
  type Share as ShareType,
  type ShareInfo,
} from "~/types"
import {
  fsMkdir,
  fsNewFile,
  fsRemove,
  fsRename,
  fsSearch,
  getExpireDate,
  getFileSize,
  handleResp,
  handleRespWithNotifySuccess,
  hoverColor,
  makeTemplateData,
  matchTemplate,
  pathJoin,
  r,
  randomPwd,
} from "~/utils"
import { getIconByObj } from "~/utils/icon"
import { LocalSettings } from "../toolbar/LocalSettings"
import {
  addTab,
  desktopClipboard,
  desktopModal,
  executeDesktopTransfer,
  navigateTab,
  pendingDrop,
  refreshPaths,
  setDesktopModal,
  setPendingDrop,
  transferBusy,
} from "./store"

export function DesktopModals() {
  const t = useT()
  const { copy } = useUtil()

  // Drop Action Modal state
  const [dropPolicy, setDropPolicy] = createSignal("default")
  const [dropFollowSeed, setDropFollowSeed] = createSignal(false)
  createEffect(() => {
    if (pendingDrop()) {
      setDropPolicy("default")
      setDropFollowSeed(false)
    }
  })

  // Paste Options Modal state
  const [pastePolicy, setPastePolicy] = createSignal("default")
  const [pasteFollowSeed, setPasteFollowSeed] = createSignal(false)
  createEffect(() => {
    if (desktopModal()?.type === "paste") {
      setPastePolicy("default")
      setPasteFollowSeed(false)
    }
  })

  // Mkdir / NewFile / Rename / Delete state
  const [overwrite, setOverwrite] = createSignal(false)
  const [followSeed, setFollowSeed] = createSignal(false)
  const [mkdirLoading, mkdirReq] = useFetch(fsMkdir)
  const [newFileLoading, newFileReq] = useFetch(fsNewFile)
  const [renameLoading, renameReq] = useFetch(fsRename)
  const [deleteLoading, deleteReq] = useFetch(fsRemove)

  createEffect(() => {
    const m = desktopModal()
    if (m) {
      setOverwrite(false)
      setFollowSeed(false)
    }
  })

  // Share Modal state
  const [shareLink, setShareLink] = createSignal("")
  const [expireStr, setExpireStr] = createSignal("")
  const [expireValid, setExpireValid] = createSignal(true)
  const [share, setShare] = createStore<ShareType>({} as ShareType)
  const [shareLoading, shareReq] = useFetch((): PResp<ShareInfo> => {
    return r.post(`/share/create`, share)
  })
  createEffect(() => {
    const m = desktopModal()
    if (m?.type === "share") {
      setShareLink("")
      setExpireStr("")
      setExpireValid(true)
      const paths = m.items.map((obj) => {
        const split = m.dir.endsWith("/") || obj.name.startsWith("/") ? "" : "/"
        return `${me().base_path}${m.dir}${split}${obj.name}`
      })
      setShare({
        files: paths,
        expires: null,
        pwd: "",
        max_accessed: 0,
        order_by: OrderBy.None,
        order_direction: OrderDirection.None,
        extract_folder: ExtractFolder.None,
        remark: "",
        readme: "",
        header: "",
      } as ShareType)
    }
  })

  // Window-scoped Search Modal state
  const searchPageSize = 100
  const [keywords, setKeywords] = createSignal("")
  const [scope, setScope] = createSignal(0)
  const [searchData, setSearchData] = createSignal({
    content: [] as SearchNode[],
    total: 0,
  })
  const [searchLoading, searchReq] = useFetch(fsSearch)
  let resetSearchPager: (() => void) | undefined

  const runSearch = async (dir: string, page = 1) => {
    if (page === 1) resetSearchPager?.()
    if (searchLoading() || !keywords().trim()) return
    setSearchData({ content: [], total: 0 })
    const resp = await searchReq(
      dir,
      keywords(),
      password(),
      scope(),
      page,
      searchPageSize,
    )
    handleResp(resp, (data) => {
      const content = data.content ?? []
      content.forEach((node) => {
        if (me().base_path && node.parent.startsWith(me().base_path)) {
          const pattern = new RegExp("^" + me().base_path)
          node.parent = node.parent.replace(pattern, "") || "/"
          if (!node.parent.startsWith("/")) node.parent = "/" + node.parent
        }
        node.path = pathJoin(node.parent, node.name)
      })
      setSearchData({ content, total: data.total })
    })
  }

  createEffect(() => {
    if (desktopModal()?.type === "search") {
      setKeywords("")
      setSearchData({ content: [], total: 0 })
    }
  })

  const closeModal = () => setDesktopModal(undefined)

  const modal = () => desktopModal()

  return (
    <>
      <LocalSettings />

      {/* 1. Cross-window Drop Action Modal */}
      <Show when={pendingDrop()}>
        {(drop) => (
          <Modal
            opened={true}
            onClose={() => {
              if (!transferBusy()) setPendingDrop(undefined)
            }}
          >
            <ModalOverlay />
            <ModalContent>
              <ModalHeader>{t("home.desktop.drop_title")}</ModalHeader>
              <ModalBody display="grid" gap="$3">
                <p style={{ "overflow-wrap": "anywhere" }}>
                  {t("home.desktop.drop_summary", {
                    count: drop().items.length,
                    source: drop().source,
                    target: drop().target,
                  })}
                </p>
                <details class="paste-file-list">
                  <summary>
                    <TbChevronRight aria-hidden="true" />
                    {t("home.workspace.paste_file_list")}
                  </summary>
                  <ul>
                    <For each={drop().items}>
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
                      checked={dropPolicy() === value}
                      disabled={transferBusy()}
                      onChange={(e) =>
                        setDropPolicy(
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
                    transferBusy() || drop().items.some((o) => o.directory)
                  }
                  checked={dropFollowSeed()}
                  onChange={(e) => setDropFollowSeed(e.currentTarget.checked)}
                >
                  {t("home.toolbar.follow_seed")}
                </Checkbox>
                <Text fontSize="$xs" color="$neutral10">
                  {t("home.desktop.drop_hint")}
                </Text>
              </ModalBody>
              <ModalFooter gap="$2" flexWrap="wrap">
                <Button
                  colorScheme="neutral"
                  disabled={transferBusy()}
                  onClick={() => setPendingDrop(undefined)}
                >
                  {t("global.cancel")}
                </Button>
                <Show when={userCan("copy")}>
                  <Button
                    colorScheme="info"
                    loading={transferBusy()}
                    onClick={async () => {
                      const d = drop()
                      const ok = await executeDesktopTransfer(
                        { mode: "copy", source: d.source, items: d.items },
                        d.target,
                        { conflict: dropPolicy(), follow: dropFollowSeed() },
                      )
                      if (ok) setPendingDrop(undefined)
                    }}
                  >
                    {t("home.desktop.copy_here")}
                  </Button>
                </Show>
                <Show when={userCan("move")}>
                  <Button
                    colorScheme="primary"
                    loading={transferBusy()}
                    onClick={async () => {
                      const d = drop()
                      const ok = await executeDesktopTransfer(
                        { mode: "move", source: d.source, items: d.items },
                        d.target,
                        { conflict: dropPolicy(), follow: dropFollowSeed() },
                      )
                      if (ok) setPendingDrop(undefined)
                    }}
                  >
                    {t("home.desktop.move_here")}
                  </Button>
                </Show>
              </ModalFooter>
            </ModalContent>
          </Modal>
        )}
      </Show>

      {/* 2. Shared Clipboard Paste Options Modal */}
      <Show when={modal()?.type === "paste" && desktopClipboard()}>
        {(clip) => {
          const target = () =>
            (modal() as { type: "paste"; target: string }).target
          return (
            <Modal
              opened={true}
              onClose={() => {
                if (!transferBusy()) closeModal()
              }}
            >
              <ModalOverlay />
              <ModalContent>
                <ModalHeader>{t("home.workspace.paste_options")}</ModalHeader>
                <ModalBody display="grid" gap="$3">
                  <p style={{ "overflow-wrap": "anywhere" }}>
                    {t("home.workspace.paste_destination", {
                      count: clip().items.length,
                    })}{" "}
                    <strong>{target()}</strong>
                  </p>
                  <details class="paste-file-list">
                    <summary>
                      <TbChevronRight aria-hidden="true" />
                      {t("home.workspace.paste_file_list")}
                    </summary>
                    <ul>
                      <For each={clip().items}>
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
                        checked={pastePolicy() === value}
                        disabled={
                          transferBusy() ||
                          (value === "merge" && clip().mode === "move")
                        }
                        onChange={(e) =>
                          setPastePolicy(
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
                      transferBusy() || clip().items.some((o) => o.directory)
                    }
                    checked={pasteFollowSeed()}
                    onChange={(e) =>
                      setPasteFollowSeed(e.currentTarget.checked)
                    }
                  >
                    {t("home.toolbar.follow_seed")}
                  </Checkbox>
                </ModalBody>
                <ModalFooter gap="$2">
                  <Button
                    colorScheme="neutral"
                    disabled={transferBusy()}
                    onClick={closeModal}
                  >
                    {t("global.cancel")}
                  </Button>
                  <Button
                    loading={transferBusy()}
                    onClick={async () => {
                      const ok = await executeDesktopTransfer(
                        clip(),
                        target(),
                        {
                          conflict: pastePolicy(),
                          follow: pasteFollowSeed(),
                          clearClipboardOnMove: true,
                        },
                      )
                      if (ok) closeModal()
                    }}
                  >
                    {t("global.confirm")}
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>
          )
        }}
      </Show>

      {/* 3. Mkdir Modal */}
      <Show when={modal()?.type === "mkdir"}>
        <ModalInput
          title="home.toolbar.input_dir_name"
          validateFilename={true}
          opened={true}
          onClose={closeModal}
          loading={mkdirLoading()}
          onSubmit={async (name) => {
            const m = modal()
            if (!m || m.type !== "mkdir") return
            const resp = await mkdirReq(pathJoin(m.dir, name))
            handleRespWithNotifySuccess(resp, () => {
              refreshPaths([m.dir])
              closeModal()
            })
          }}
        />
      </Show>

      {/* 4. New File Modal */}
      <Show when={modal()?.type === "new_file"}>
        <ModalInput
          title="home.toolbar.input_filename"
          validateFilename={true}
          opened={true}
          onClose={closeModal}
          loading={newFileLoading()}
          footerSlot={
            <Checkbox
              mr="auto"
              checked={overwrite()}
              onChange={() => setOverwrite((v) => !v)}
            >
              {t("home.conflict_policy.overwrite_existing")}
            </Checkbox>
          }
          onSubmit={async (name) => {
            const m = modal()
            if (!m || m.type !== "new_file") return
            const resp = await newFileReq(
              pathJoin(m.dir, name),
              password(),
              overwrite(),
            )
            handleRespWithNotifySuccess(resp, () => {
              refreshPaths([m.dir])
              closeModal()
            })
          }}
        />
      </Show>

      {/* 5. Rename Modal */}
      <Show when={modal()?.type === "rename"}>
        {(() => {
          const m = modal() as Extract<
            NonNullable<ReturnType<typeof modal>>,
            { type: "rename" }
          >
          return (
            <ModalInput
              title="home.toolbar.input_new_name"
              validateFilename={true}
              isRenamingFile={!m.item.is_dir}
              defaultValue={m.item.name}
              opened={true}
              onClose={closeModal}
              loading={renameLoading()}
              footerSlot={
                <VStack mr="auto" spacing="$2" alignItems="start">
                  <Checkbox
                    checked={overwrite()}
                    onChange={() => setOverwrite((v) => !v)}
                  >
                    {t("home.conflict_policy.overwrite_existing")}
                  </Checkbox>
                  <Checkbox
                    checked={followSeed()}
                    disabled={m.item.is_dir}
                    onChange={() => setFollowSeed((v) => !v)}
                  >
                    {t("home.toolbar.follow_seed")}
                  </Checkbox>
                </VStack>
              }
              onSubmit={async (name) => {
                const resp = await renameReq(
                  pathJoin(m.dir, m.item.name),
                  name,
                  overwrite(),
                  followSeed(),
                )
                handleRespWithNotifySuccess(resp, () => {
                  refreshPaths([m.dir])
                  if (m.isFileView && m.tabId !== undefined) {
                    navigateTab(m.windowId, m.tabId, pathJoin(m.dir, name), {
                      replace: true,
                    })
                  }
                  closeModal()
                })
              }}
            />
          )
        })()}
      </Show>

      {/* 6. Delete Modal */}
      <Show when={modal()?.type === "delete"}>
        {(() => {
          const m = modal() as Extract<
            NonNullable<ReturnType<typeof modal>>,
            { type: "delete" }
          >
          return (
            <Modal opened={true} onClose={closeModal} size="md">
              <ModalOverlay />
              <ModalContent>
                <ModalHeader>{t("home.toolbar.delete")}</ModalHeader>
                <ModalBody>
                  <p>{t("home.toolbar.delete-tips")}</p>
                  <Text fontSize="$sm" color="$neutral11" mt="$1">
                    {m.items.map((o) => o.name).join(", ")}
                  </Text>
                  <Checkbox
                    mt="$2"
                    checked={followSeed()}
                    disabled={m.items.some((obj) => obj.is_dir)}
                    onChange={() => setFollowSeed((v) => !v)}
                  >
                    {t("home.toolbar.follow_seed")}
                  </Checkbox>
                </ModalBody>
                <ModalFooter gap="$2">
                  <Button colorScheme="neutral" onClick={closeModal}>
                    {t("global.cancel")}
                  </Button>
                  <Button
                    colorScheme="danger"
                    loading={deleteLoading()}
                    onClick={async () => {
                      const resp = await deleteReq(
                        m.dir,
                        m.items.map((obj) => obj.name),
                        followSeed(),
                      )
                      handleRespWithNotifySuccess(resp, () => {
                        refreshPaths([m.dir])
                        if (m.isFileView && m.tabId !== undefined) {
                          navigateTab(m.windowId, m.tabId, m.dir, {
                            replace: true,
                          })
                        }
                        closeModal()
                      })
                    }}
                  >
                    {t("global.confirm")}
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>
          )
        })()}
      </Show>

      {/* 7. Share Modal */}
      <Show when={modal()?.type === "share"}>
        <Modal opened={true} onClose={closeModal} size="lg">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>{t("home.toolbar.share")}</ModalHeader>
            <Switch
              fallback={
                <>
                  <ModalBody>
                    <Textarea variant="filled" value={shareLink()} readonly />
                  </ModalBody>
                  <ModalFooter gap="$2">
                    <Button
                      colorScheme="primary"
                      onClick={() => copy(shareLink())}
                    >
                      {t("shares.copy_msg")}
                    </Button>
                    <Button colorScheme="info" onClick={closeModal}>
                      {t("global.confirm")}
                    </Button>
                  </ModalFooter>
                </>
              }
            >
              <Match when={shareLink() === ""}>
                <ModalBody>
                  <VStack spacing="$1" alignItems="flex-start">
                    <Text size="sm">{t("shares.id")}</Text>
                    <Input
                      size="sm"
                      value={share.id ?? ""}
                      maxLength={64}
                      placeholder={t("shares.id_placeholder")}
                      onInput={(e) => setShare("id", e.currentTarget.value)}
                    />
                    <Text size="sm">{t("shares.remark")}</Text>
                    <Textarea
                      size="sm"
                      value={share.remark}
                      onInput={(e) => setShare("remark", e.currentTarget.value)}
                    />
                    <Text size="sm">{t("shares.extract_folder")}</Text>
                    <Select
                      size="sm"
                      value={share.extract_folder}
                      onChange={(e) => setShare("extract_folder", e)}
                    >
                      <SelectOptions
                        options={[
                          {
                            key: ExtractFolder.Front,
                            label: t("shares.extract_folders.front"),
                          },
                          {
                            key: ExtractFolder.Back,
                            label: t("shares.extract_folders.back"),
                          },
                        ]}
                      />
                    </Select>
                    <Text size="sm">{t("shares.pwd")}</Text>
                    <HStack spacing="$1" w="$full">
                      <Input
                        size="sm"
                        value={share.pwd}
                        onInput={(e) => setShare("pwd", e.currentTarget.value)}
                      />
                      <IconButton
                        colorScheme="neutral"
                        size="sm"
                        aria-label="random"
                        icon={<TbRefresh />}
                        onClick={() => setShare("pwd", randomPwd())}
                      />
                    </HStack>
                    <Text size="sm">{t("shares.expires")}</Text>
                    <Input
                      size="sm"
                      invalid={!expireValid()}
                      value={expireStr()}
                      placeholder="yyyy-MM-dd HH:mm:ss or +1w1d1H1m1s1ms"
                      onInput={(e) => {
                        const v = e.currentTarget.value
                        setExpireStr(v)
                        if (!v) {
                          setExpireValid(true)
                          setShare("expires", null)
                          return
                        }
                        const date = getExpireDate(v)
                        if (isNaN(date.getTime())) {
                          setExpireValid(false)
                        } else {
                          setExpireValid(true)
                          setShare("expires", date.toISOString())
                        }
                      }}
                    />
                  </VStack>
                </ModalBody>
                <ModalFooter gap="$2">
                  <Button colorScheme="neutral" onClick={closeModal}>
                    {t("global.cancel")}
                  </Button>
                  <Button
                    colorScheme="info"
                    disabled={!expireValid()}
                    loading={shareLoading()}
                    onClick={async () => {
                      const resp = await shareReq()
                      handleResp(resp, (data) => {
                        const templateData = makeTemplateData(data, {
                          site_title: getSetting("site_title"),
                        })
                        setShareLink(
                          matchTemplate(
                            getSetting("share_summary_content"),
                            templateData,
                          ),
                        )
                      })
                    }}
                  >
                    {t("global.confirm")}
                  </Button>
                </ModalFooter>
              </Match>
            </Switch>
          </ModalContent>
        </Modal>
      </Show>

      {/* 8. Window-scoped Search Modal */}
      <Show when={modal()?.type === "search"}>
        {(() => {
          const m = modal() as Extract<
            NonNullable<ReturnType<typeof modal>>,
            { type: "search" }
          >
          return (
            <Modal
              opened={true}
              onClose={closeModal}
              size="2xl"
              initialFocus="#desktop-search-input"
              scrollBehavior="inside"
            >
              <ModalOverlay bg="$blackAlpha5" />
              <ModalContent mx="$2">
                <ModalCloseButton />
                <ModalHeader>
                  {t("home.search.search")} · {m.dir}
                </ModalHeader>
                <ModalBody>
                  <VStack w="$full" spacing="$2">
                    <HStack w="$full" spacing="$2">
                      <SelectWrapper
                        w="$32"
                        value={scope()}
                        onChange={(v) => setScope(v)}
                        options={["all", "folder", "file"].map((v, i) => ({
                          value: i,
                          label: t(`home.search.scopes.${v}`),
                        }))}
                      />
                      <Input
                        id="desktop-search-input"
                        value={keywords()}
                        onInput={(e) => setKeywords(e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && keywords().trim()) {
                            void runSearch(m.dir, 1)
                          }
                        }}
                      />
                      <IconButton
                        flexShrink={0}
                        aria-label="search"
                        icon={<BsSearch />}
                        loading={searchLoading()}
                        disabled={!keywords().trim()}
                        onClick={() => void runSearch(m.dir, 1)}
                      />
                    </HStack>
                    <Switch>
                      <Match when={searchLoading()}>
                        <FullLoading />
                      </Match>
                      <Match when={searchData().content.length === 0}>
                        <Text size="lg" my="$6" color="$neutral10">
                          {t("home.search.no_result")}
                        </Text>
                      </Match>
                    </Switch>
                    <VStack w="$full">
                      <For each={searchData().content}>
                        {(item) => (
                          <HStack
                            w="$full"
                            borderBottom={`1px solid ${hoverColor()}`}
                            _hover={{ bgColor: hoverColor() }}
                            rounded="$md"
                            cursor="pointer"
                            px="$2"
                            py="$1"
                            onClick={() => {
                              navigateTab(m.windowId, m.tabId, item.path)
                              closeModal()
                            }}
                            onMouseDown={(e) => {
                              if (e.button === 1) e.preventDefault()
                            }}
                            onAuxClick={(e) => {
                              if (e.button === 1) {
                                e.preventDefault()
                                addTab(m.windowId, item.path, true)
                                closeModal()
                              }
                            }}
                          >
                            <Icon
                              boxSize="$6"
                              color={getMainColor()}
                              as={getIconByObj(item)}
                              mr="$1"
                            />
                            <VStack flex={1} spacing="$0_5" alignItems="start">
                              <Text css={{ wordBreak: "break-all" }}>
                                {item.name}
                                <Show when={item.size > 0 || !item.is_dir}>
                                  <Badge colorScheme="info" ml="$2">
                                    {getFileSize(item.size)}
                                  </Badge>
                                </Show>
                              </Text>
                              <Text color="$neutral10" size="xs">
                                {item.parent}
                              </Text>
                            </VStack>
                          </HStack>
                        )}
                      </For>
                    </VStack>
                    <Paginator
                      total={searchData().total}
                      defaultPageSize={searchPageSize}
                      onChange={(p) => void runSearch(m.dir, p)}
                      setResetCallback={(fn) => (resetSearchPager = fn)}
                    />
                  </VStack>
                </ModalBody>
              </ModalContent>
            </Modal>
          )
        })()}
      </Show>
    </>
  )
}
