import { assetPath } from "~/utils"

export const useCDN = () => {
  const staticPath = assetPath("static")

  // OpenList Resource CDN: https://github.com/OpenListTeam/OpenList-Resource
  const resource = "https://res.oplist.org.cn"

  // npmmirror CDN, whitelist
  // Available: https://github.com/cnpm/unpkg-white-list
  const npm = (name: string, version: string, path: string) => {
    // https://registry.npmmirror.com/monaco-editor/0.55.1/files/min/vs/loader.js
    return `https://registry.npmmirror.com/${name}/${version}/files/${path}`

    // https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs/loader.js
    // return `https://cdn.jsdelivr.net/npm/${name}@${version}/${path}`
  }

  const res = (path: string) => {
    return `${resource}/${path}`
  }

  const monacoPath = () => `${staticPath}/monaco-editor/vs`

  const katexCSSPath = () => `${staticPath}/katex/katex.min.css`

  const mermaidJSPath = () => `${staticPath}/mermaid/mermaid.min.js`

  const libHeifPath = () => `${staticPath}/libheif`

  const libAssPath = () => `${staticPath}/libass-wasm`

  const fontsPath = () => `${staticPath}/fonts`

  const jszipPath = (version: "2.6.1" | "3.10.1") =>
    `${staticPath}/jszip/${version}/jszip.min.js`

  const fflatePath = () => `${staticPath}/fflate/index.js`

  // Preview libs served locally to minimize external CDN requests
  const pptBasePath = () => `${staticPath}/ppt.js`
  const docxPreviewPath = () => `${staticPath}/docx-preview/docx-preview.min.js`
  const excelJSPath = () => `${staticPath}/exceljs/exceljs.min.js`
  // Legacy Flash WASM (~28 MiB) stays on resource CDN
  const rufflePath = () => res("ruffle/ruffle.js")

  return {
    npm,
    res,
    monacoPath,
    katexCSSPath,
    mermaidJSPath,
    libHeifPath,
    libAssPath,
    fontsPath,
    jszipPath,
    fflatePath,
    pptBasePath,
    docxPreviewPath,
    excelJSPath,
    rufflePath,
  }
}
