import path from "path"
import { defineConfig } from "vite"
import solidPlugin from "vite-plugin-solid"
import legacy from "@vitejs/plugin-legacy"
import { dynamicBase } from "vite-plugin-dynamic-base"
import { viteStaticCopy } from "vite-plugin-static-copy"
import { externalHtmlEntry } from "./scripts/external-html-entry"

export default defineConfig({
  resolve: {
    alias: {
      "~": path.resolve(__dirname, "src"),
      // "@solidjs/router": path.resolve(__dirname, "solid-router/src"),
      "solid-icons": path.resolve(__dirname, "node_modules/solid-icons"),
    },
  },
  plugins: [
    solidPlugin(),
    legacy({
      targets: ["defaults"],
    }),
    dynamicBase(),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/monaco-editor/min/*",
          dest: "static/monaco-editor",
        },
        {
          src: "node_modules/docx-preview/dist/docx-preview.min.js",
          dest: "static/docx-preview",
        },
        {
          src: "node_modules/katex/dist/katex.min.css",
          dest: "static/katex",
        },
        {
          src: "node_modules/katex/dist/fonts/*",
          dest: "static/katex/fonts",
        },
        {
          src: "node_modules/mermaid/dist/mermaid.min.js",
          dest: "static/mermaid",
        },
        {
          src: "node_modules/libheif-js/libheif-wasm/libheif.{js,wasm}",
          dest: "static/libheif",
        },
        {
          src: "node_modules/@jellyfin/libass-wasm/dist/js/subtitles-octopus-worker.{js,wasm}",
          dest: "static/libass-wasm",
        },
        {
          src: "src/components/artplayer-plugin-ass/fonts/*",
          dest: "static/fonts",
        },
      ],
    }),
    externalHtmlEntry(),
  ],
  base: process.env.NODE_ENV === "production" ? "/__dynamic_base__/" : "/",
  // base: "/",
  build: {
    // target: "es2015", //next
    // polyfillDynamicImport: false,
  },
  // experimental: {
  //   renderBuiltUrl: (filename, { type, hostId, hostType }) => {
  //     if (type === "asset") {
  //       return { runtime: `window.OPENLIST_CONFIG.cdn/${filename}` };
  //     }
  //     return { relative: true };
  //   },
  // },
  server: {
    host: "0.0.0.0",
    proxy: {
      "/api": {
        // DEV_PROXY_TARGET 允许 dev 时对接不同后端：
        //   Go 版 OpenList 后端   -> 默认 http://localhost:5244
        //   OpenListNext(TS) 后端 -> DEV_PROXY_TARGET=http://localhost:8787
        target: process.env.DEV_PROXY_TARGET || "http://localhost:5244",
        changeOrigin: true,
        // rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
})
