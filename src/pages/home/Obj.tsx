import { Text, useColorModeValue, VStack, Button } from "@hope-ui/solid"
import {
  createEffect,
  createMemo,
  lazy,
  Match,
  on,
  onCleanup,
  Show,
  Suspense,
  Switch,
} from "solid-js"
import { Error, FullLoading, LinkWithBase } from "~/components"
import { getGlobalPage, useObjTitle, usePath, useRouter, useT } from "~/hooks"
import {
  getHistoryKey,
  getPagination,
  objStore,
  password,
  recordHistory,
  setPassword,
  /*layout,*/ State,
  me,
} from "~/store"
import { bus } from "~/utils"
import { workspaceScroller } from "~/utils/workspaceScroll"
import { UserMethods } from "~/types"

const Folder = lazy(() => import("./folder/Folder"))
const File = lazy(() => import("./file/File"))
const Password = lazy(() => import("./Password"))
// const ListSkeleton = lazy(() => import("./Folder/ListSkeleton"));
// const GridSkeleton = lazy(() => import("./Folder/GridSkeleton"));

export const Obj = (props: { listHeader: HTMLElement }) => {
  const t = useT()
  const cardBg = useColorModeValue("white", "$neutral3")
  const { pathname, searchParams, isShare, to } = useRouter()
  const { handleFolder, handlePathChange, refresh } = usePath()
  const pagination = getPagination()
  const page = createMemo(() => {
    return pagination.type === "pagination"
      ? parseInt(searchParams["page"], 10) || 1
      : undefined
  })
  let lastPathname: string
  let lastPage: number | undefined
  const directoryViews = new Map<
    string,
    { scrollTop: number; loadedPage: number }
  >()
  let routeVersion = 0
  onCleanup(() => {
    routeVersion++
  })
  createEffect(
    on([pathname, page], async ([pathname, page]) => {
      if (searchParams["pwd"]) {
        setPassword(searchParams["pwd"])
      }
      const version = ++routeVersion
      const panel = workspaceScroller()
      const parent = pathname.replace(/\/$/, "")
      const returningUp =
        lastPathname?.startsWith(parent + "/") && lastPathname !== pathname
      const savedView = returningUp
        ? directoryViews.get(getHistoryKey(pathname, page))
        : undefined
      const changed = lastPathname !== pathname
      if (lastPathname) {
        if (
          !objStore.err &&
          [State.Folder, State.FetchingMore].includes(objStore.state)
        ) {
          directoryViews.set(getHistoryKey(lastPathname, lastPage), {
            scrollTop: panel.scrollTop,
            loadedPage: getGlobalPage(),
          })
        }
        recordHistory(lastPathname, lastPage)
      }
      lastPathname = pathname
      lastPage = page
      useObjTitle()
      await handlePathChange(pathname, page)
      if (version !== routeVersion) return
      if (changed && !objStore.err) bus.emit("tree-ready", pathname)
      if (!savedView) return
      if (
        pagination.type === "load_more" ||
        pagination.type === "auto_load_more"
      ) {
        while (
          version === routeVersion &&
          objStore.state === State.Folder &&
          !objStore.err &&
          getGlobalPage() < savedView.loadedPage &&
          objStore.objs.length < objStore.total
        ) {
          const loaded = getGlobalPage()
          await handleFolder(pathname, loaded + 1, undefined, true)
          if (getGlobalPage() <= loaded) break
        }
      }
      requestAnimationFrame(() => {
        if (
          version === routeVersion &&
          !objStore.err &&
          objStore.state === State.Folder
        )
          panel.scrollTop = savedView.scrollTop
      })
    }),
  )

  const isStorageError = createMemo(() => {
    const err = objStore.err ?? ""
    return (
      err.includes("storage not found") || err.includes("please add a storage")
    )
  })

  const shouldShowStorageButton = createMemo(() => {
    return isStorageError() && UserMethods.is_admin(me())
  })

  const storageErrorActions = () => (
    <Button colorScheme="accent" onClick={() => to("/@manage/storages")}>
      {t("global.go_to_storages")}
    </Button>
  )
  return (
    <VStack
      class="obj-box"
      w="$full"
      rounded="$xl"
      bgColor={cardBg()}
      p="$2"
      shadow="$lg"
      spacing="$2"
    >
      <Suspense fallback={<FullLoading />}>
        <Switch>
          <Match when={objStore.err}>
            <Error
              msg={objStore.err}
              disableColor
              actions={
                shouldShowStorageButton() ? storageErrorActions() : undefined
              }
            />
          </Match>
          <Match
            when={[State.FetchingObj, State.FetchingObjs].includes(
              objStore.state,
            )}
          >
            <FullLoading />
            {/* <Show when={layout() === "list"} fallback={<GridSkeleton />}>
              <ListSkeleton />
            </Show> */}
          </Match>
          <Match when={objStore.state === State.NeedPassword}>
            <Password
              title={
                isShare()
                  ? t("shares.input_password")
                  : t("home.input_password")
              }
              password={password}
              setPassword={setPassword}
              enterCallback={() => refresh(true)}
            >
              <Show when={!isShare()}>
                <Text>{t("global.have_account")}</Text>
                <Text
                  color="$info9"
                  as={LinkWithBase}
                  href={`/@login?redirect=${encodeURIComponent(
                    location.pathname,
                  )}`}
                >
                  {t("global.go_login")}
                </Text>
              </Show>
            </Password>
          </Match>
          <Match
            when={[State.Folder, State.FetchingMore].includes(objStore.state)}
          >
            <Folder listHeader={props.listHeader} />
          </Match>
          <Match when={objStore.state === State.File}>
            <File />
          </Match>
        </Switch>
      </Suspense>
    </VStack>
  )
}
