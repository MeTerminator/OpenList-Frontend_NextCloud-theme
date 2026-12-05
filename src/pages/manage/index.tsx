import "~/app/workspace.css"
import { Box, Center, Flex, HStack } from "@hope-ui/solid"
import { SwitchColorMode, SwitchLanguageWhite } from "~/components"
import { useT, useTitle } from "~/hooks"
import { Header } from "./Header"
import { SideMenu } from "./SideMenu"
import { side_menu_items } from "./sidemenu_items"
import { Route, Routes } from "@solidjs/router"
import { createMemo, For } from "solid-js"
import { routes } from "./routes"
import { getBackendKind } from "~/utils/backend"

const Manage = () => {
  const t = useT()
  useTitle(() => t("manage.title"))
  const visibleRoutes = createMemo(() =>
    routes.filter((r) => !r.backend || r.backend.includes(getBackendKind())),
  )
  return (
    <Box
      class="cloud-shell manage-shell"
      css={{
        "--hope-colors-background": "var(--hope-colors-loContrast)",
      }}
      w="$full"
    >
      <Header />
      <Flex class="manage-frame" w="$full">
        <Box
          class="manage-rail"
          display={{ "@initial": "none", "@sm": "block" }}
          w="$56"
          h="$full"

          overflowY="auto"
        >
          <SideMenu items={side_menu_items} />
          <Center>
            <HStack spacing="$4" p="$2" color="$neutral11">
              <SwitchLanguageWhite />
              <SwitchColorMode />
            </HStack>
          </Center>
        </Box>
        <Box
          as="main"
          class="manage-content"
          w={{
            "@initial": "$full",
            "@sm": "calc(100% - 14rem)",
          }}
          p="$4"
          overflowY="auto"
        >
          <Routes>
            <For each={visibleRoutes()}>
              {(route) => {
                return <Route path={route.to!} component={route.component} />
              }}
            </For>
          </Routes>
        </Box>
      </Flex>
    </Box>
  )
}

export default Manage
