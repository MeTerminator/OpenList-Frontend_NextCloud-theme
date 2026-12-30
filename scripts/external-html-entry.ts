import { createHash } from "node:crypto"
import { parse } from "node-html-parser"
import type { Plugin } from "vite"

export function externalHtmlEntry(): Plugin {
  let base: string
  let assetsDir: string
  return {
    name: "openlist-external-html-entry",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      base = config.base
      assetsDir = config.build.assetsDir
    },
    generateBundle({ format }, bundle) {
      if (format !== "es") return

      const entry = bundle["index.html"]
      if (entry?.type !== "asset" || typeof entry.source !== "string") return

      const document = parse(entry.source, { comment: true })
      const modern = document.querySelector(
        `script[type="module"][src^="${base}"]`,
      )
      const probe = document
        .querySelectorAll('script[type="module"]')
        .find((script) =>
          script.innerHTML.includes("window.__vite_is_modern_browser=true"),
        )
      const fallback = document
        .querySelectorAll('script[type="module"]')
        .find((script) =>
          script.innerHTML.includes("vite: loading legacy chunks"),
        )
      const legacyPolyfill = document.getElementById("vite-legacy-polyfill")
      const legacyEntry = document.getElementById("vite-legacy-entry")
      const safariFix = document.querySelector("script[nomodule]:not([id])")
      const config = document
        .querySelectorAll("script")
        .find((script) => script.innerHTML.includes("window.OPENLIST_CONFIG ="))

      const modernPath = modern?.getAttribute("src")
      const polyfillPath = legacyPolyfill?.getAttribute("src")
      const legacyPath = legacyEntry?.getAttribute("data-src")
      if (
        !config ||
        !modernPath ||
        !probe ||
        !fallback ||
        !polyfillPath ||
        !legacyPath
      ) {
        this.error(
          "The Vite HTML entry is missing its configuration or browser startup tags.",
        )
      }

      const assetPath = (url: string) => "/" + url.slice(base.length)
      const links = document.querySelectorAll(`link[href^="${base}"]`)
      const styles = links.filter(
        (link) => link.getAttribute("rel") === "stylesheet",
      )
      const preloads = links.filter(
        (link) => link.getAttribute("rel") === "modulepreload",
      )
      for (const link of links) {
        const rel = link.getAttribute("rel")
        if (rel !== "stylesheet" && rel !== "modulepreload") {
          link.setAttribute("href", assetPath(link.getAttribute("href")!))
        }
      }

      const emitScript = (name: string, source: string) => {
        const hash = createHash("sha256")
          .update(source)
          .digest("hex")
          .slice(0, 16)
        const fileName = `${assetsDir}/${name}-${hash}.js`
        this.emitFile({ type: "asset", fileName, source })
        return "/" + fileName
      }

      const importMap = document.querySelector(
        'script[type="systemjs-importmap"]',
      )
      const importMapPath = importMap
        ? emitScript("openlist-legacy-importmap", importMap.innerHTML)
        : undefined
      const probePath = emitScript("openlist-browser-check", probe.innerHTML)
      const bootPath = emitScript(
        "openlist-start",
        `(function(){
  var base = window.__dynamic_base__;
  function loadScript(path, type, onload, onerror) {
    var script = document.createElement("script");
    if (type) script.type = type;
    script.crossOrigin = "anonymous";
    script.src = base + path;
    if (onload) script.onload = onload;
    if (onerror) script.onerror = onerror;
    document.head.appendChild(script);
  }
  function loadLinks(paths, rel) {
    for (var i = 0; i < paths.length; i++) {
      var link = document.createElement("link");
      link.rel = rel;
      link.crossOrigin = "anonymous";
      link.href = base + paths[i];
      document.head.appendChild(link);
    }
  }
  function loadLegacy() {
    ${
      importMapPath
        ? `var map = document.createElement("script");
    map.type = "systemjs-importmap";
    map.src = base + ${JSON.stringify(importMapPath)};
    document.head.appendChild(map);`
        : ""
    }
    loadScript(${JSON.stringify(assetPath(polyfillPath))}, "", function() {
      window.System.import(base + ${JSON.stringify(assetPath(legacyPath))});
    });
  }
  function start() {
    if (!("noModule" in document.createElement("script"))) {
      loadLegacy();
      return;
    }
    loadLinks(${JSON.stringify(preloads.map((link) => assetPath(link.getAttribute("href")!)))}, "modulepreload");
    loadScript(${JSON.stringify(probePath)}, "module", function() {
      if (window.__vite_is_modern_browser) {
        loadScript(${JSON.stringify(assetPath(modernPath))}, "module");
      } else {
        loadLegacy();
      }
    }, loadLegacy);
  }
  loadLinks(${JSON.stringify(styles.map((link) => assetPath(link.getAttribute("href")!)))}, "stylesheet");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();`,
      )

      for (const tag of [
        modern,
        probe,
        fallback,
        legacyPolyfill,
        legacyEntry,
        safariFix,
        importMap,
        ...styles,
        ...preloads,
      ]) {
        tag?.remove()
      }

      // Only the bootstrap URL is resolved inline so installations serving HTML
      // and hashed assets from different origins can still share one entry page.
      config.innerHTML =
        config.innerHTML.trimEnd() +
        `
      var startup = document.createElement("script")
      startup.src = window.__dynamic_base__ + ${JSON.stringify(bootPath)}
      document.head.appendChild(startup)
    `
      entry.source = document.toString().replace(/^\s*\n/gm, "")
    },
  }
}
