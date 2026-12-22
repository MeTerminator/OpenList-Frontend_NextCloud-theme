import fs from "fs"
import path from "path"

const root = "./src/lang"
const entry = "entry.ts"
const sourceDir = path.join(root, "en")
const sourceFiles = fs
  .readdirSync(sourceDir)
  .filter((file) => file.endsWith(".json"))
const workspaceTranslations = JSON.parse(
  fs.readFileSync(
    new URL("./workspace-translations.json", import.meta.url),
    "utf8",
  ),
)
const langs = fs.readdirSync(root)
langs
  .filter((lang) => lang !== "en")
  .forEach((lang) => {
    const langDir = path.join(root, lang)
    sourceFiles.forEach((file) => {
      const target = path.join(langDir, file)
      if (!fs.existsSync(target)) {
        fs.copyFileSync(path.join(sourceDir, file), target)
      }
    })
    // Older translation bundles include pictograms in media navigation labels.
    const mediaPath = path.join(langDir, "media.json")
    const media = JSON.parse(
      fs.readFileSync(mediaPath, "utf8").replace(/^\uFEFF/, ""),
    )
    for (const section of ["image", "book", "music", "video"]) {
      for (const key of ["title", "favorite", "favorited"]) {
        if (typeof media[section]?.[key] === "string")
          media[section][key] = media[section][key].replace(
            /^[\p{Extended_Pictographic}☆]\uFE0F?\s+/u,
            "",
          )
      }
    }
    fs.writeFileSync(mediaPath, JSON.stringify(media, null, 2) + "\n")
    if (workspaceTranslations[lang]) {
      const file = path.join(langDir, "home.json")
      const home = JSON.parse(
        fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""),
      )
      const listSort = {
        "zh-CN": [
          "列表默认排序（全部目录）",
          "默认列表",
          "名称顺序",
          "名称倒序",
        ],
        "zh-TW": [
          "列表預設排序（所有目錄）",
          "預設列表",
          "名稱遞增",
          "名稱遞減",
        ],
      }[lang]
      if (listSort) {
        const [label, original, asc, desc] = listSort
        home.local_settings ??= {}
        home.local_settings.global_default_sort = label
        home.local_settings.global_default_sort_options = {
          original,
          asc,
          desc,
        }
      }
      home.workspace = { ...workspaceTranslations[lang], ...home.workspace }
      fs.writeFileSync(file, JSON.stringify(home, null, 2) + "\n")
    }
    fs.copyFileSync(path.join(sourceDir, entry), path.join(langDir, entry))
  })
