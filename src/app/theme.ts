import { globalCss, HopeThemeConfig } from "@hope-ui/solid"
import { hoverColor } from "~/utils"

// Use Hope tokens here so portaled dialogs and menus follow the active theme.
const focusRing = { outline: "2px solid $info9", outlineOffset: "2px" }
const field = {
  rounded: "10px",
  borderColor: "$neutral7",
  bgColor: "$loContrast",
  _focus: { borderColor: "$info9", boxShadow: "0 0 0 1px $colors$info9" },
  _invalid: { borderColor: "$danger9" },
} as const
const surface = {
  rounded: "16px",
  border: "1px solid $neutral5",
  bgColor: "$loContrast",
  shadow: "0 8px 32px rgb(12 39 58 / 18%)",
} as const
const option = { rounded: "10px", minH: "38px", px: "$3" } as const
const overlay = { bgColor: "rgb(15 34 48 / 46%)" } as const
const title = { fontSize: "$xl", fontWeight: "$semibold", pb: "$3" } as const

const theme: HopeThemeConfig = {
  initialColorMode: "system",
  lightTheme: {
    colors: {
      background: "#f7f8fa",
      info3: "#e5f3fb",
      info4: "#d5ebf8",
      info8: "#579ac0",
      info9: "#006da7",
      info10: "#005e91",
      info11: "#005785",
    },
  },
  darkTheme: {
    colors: {
      info3: "#19394c",
      info4: "#21485e",
      info8: "#5498bd",
      info9: "#177ab2",
      info10: "#1471a5",
      info11: "#9bd5f5",
    },
  },
  components: {
    Button: {
      baseStyle: {
        root: {
          rounded: "$full",
          fontWeight: "$semibold",
          _focusVisible: focusRing,
        },
      },
      defaultProps: { root: { colorScheme: "neutral", variant: "subtle" } },
    },
    IconButton: { defaultProps: { colorScheme: "neutral", variant: "ghost" } },
    Input: {
      baseStyle: { input: field },
      defaultProps: { input: { variant: "outline" } },
    },
    Textarea: {
      baseStyle: { ...field, resize: "vertical", wordBreak: "break-all" },
      defaultProps: { variant: "outline" },
    },
    Select: {
      baseStyle: {
        trigger: field,
        content: surface,
        option,
        optionIndicator: { color: "$info11" },
      },
      defaultProps: { root: { variant: "outline" } },
    },
    Checkbox: {
      baseStyle: { control: { rounded: "5px" } },
      defaultProps: { root: { colorScheme: "info", variant: "outline" } },
    },
    Switch: {
      baseStyle: { control: { rounded: "$full" } },
      defaultProps: { root: { colorScheme: "info" } },
    },
    Menu: { baseStyle: { content: { ...surface, p: "$1_5" }, item: option } },
    Popover: { baseStyle: { content: surface } },
    Modal: {
      baseStyle: {
        overlay,
        content: { ...surface, rounded: "22px" },
        header: title,
        closeButton: { rounded: "$full" },
        footer: { gap: "$2" },
      },
    },
    Drawer: {
      baseStyle: {
        overlay,
        content: { bgColor: "$loContrast" },
        header: title,
        closeButton: { rounded: "$full" },
      },
    },
    Notification: { baseStyle: { root: { rounded: "16px", shadow: "$md" } } },
    Alert: { baseStyle: { root: { rounded: "14px" } } },
    Anchor: {
      baseStyle: {
        rounded: "$lg",
        px: "$1_5",
        py: "$1",
        _hover: { bgColor: hoverColor(), textDecoration: "none" },
        _focusVisible: focusRing,
      },
    },
  },
}

export const globalStyles = globalCss({
  "*": {
    margin: 0,
    padding: 0,
  },
  html: {
    fontFamily: `-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol" !important`,
  },
  "#root": {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },
  ".hope-breadcrumb__list": {
    flexWrap: "wrap",
    rowGap: "0 !important",
  },
  ".lightgallery-container": {
    "& .lg-backdrop": {
      zIndex: "$popover",
    },
    "& .lg-outer": {
      zIndex: "calc($popover + 10)",
    },
  },
  ".viselect-selection-area": {
    background: "rgba(46, 115, 252, 0.11)",
    border: "2px solid rgba(98, 155, 255, 0.81)",
    borderRadius: "0.1em",
  },
  ".viselect-container": {
    userSelect: "none",
    "& .viselect-item": {
      "-webkit-user-drag": "none",
      "& img": {
        "-webkit-user-drag": "none",
      },
    },
  },
})

export { theme }
