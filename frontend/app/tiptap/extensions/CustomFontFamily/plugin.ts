import { CssTypes, parse } from "@adobe/css-tools"
import type { Node } from "@tiptap/pm/model"
import { Plugin, PluginKey, type PluginView } from "@tiptap/pm/state"
import ky from "ky"

import { getOS } from "@/lib/utils"

type FontState = { font: string; status: "pending" | "loading" | "loaded" }

const WEIGHT_MAP: Record<string, number> = {
  Thin: 100,
  ExtraLight: 200,
  Light: 300,
  Medium: 500,
  SemiBold: 600,
  Bold: 700,
  ExtraBold: 800,
  Black: 900,
}

type FontPluginStateEvent = {
  type: "set_fonts"
  data: { fonts: FontState[] }
}
export const fontLoaderPluginKey = new PluginKey<FontState[]>("fontLoader")

const descriptorMap: Record<string, keyof FontFaceDescriptors> = {
  "font-style": "style",
  "font-weight": "weight",
  "font-display": "display",
  "unicode-range": "unicodeRange",
}

const webSafeFonts = new Set([
  "Arial",
  "Arial Black",
  "Book Antiqua",
  "Brush Script MT",
  "Courier New",
  "Garamond",
  "Georgia",
  "Impact",
  "Lucida Bright",
  "Palatino",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
])

const macFonts = new Set([
  // Source - https://stackoverflow.com/a/62755574
  // Posted by chris, modified by community. See post 'Timeline' for change history
  // Retrieved 2025-11-14, License - CC BY-SA 4.0
  "American Typewriter",
  "Andale Mono",
  "Aptos",
  "Arial",
  "Arial Black",
  "Arial Narrow",
  "Arial Rounded MT Bold",
  "Arial Unicode MS",
  "Avenir",
  "Avenir Next",
  "Avenir Next Condensed",
  "Baskerville",
  "Big Caslon",
  "Bodoni 72",
  "Bodoni 72 Oldstyle",
  "Bodoni 72 Smallcaps",
  "Bradley Hand",
  "Brush Script MT",
  "Chalkboard",
  "Chalkboard SE",
  "Chalkduster",
  "Charter",
  "Cochin",
  "Comic Sans MS",
  "Copperplate",
  "Courier",
  "Courier New",
  "Didot",
  "DIN Alternate",
  "DIN Condensed",
  "Futura",
  "Geneva",
  "Georgia",
  "Gill Sans",
  "Helvetica",
  "Helvetica Neue",
  "Herculanum",
  "Hoefler Text",
  "Impact",
  "Lucida Grande",
  "Luminari",
  "Marker Felt",
  "Menlo",
  "Microsoft Sans Serif",
  "Monaco",
  "Noteworthy",
  "Optima",
  "Palatino",
  "Papyrus",
  "Phosphate",
  "Rockwell",
  "Savoye LET",
  "SignPainter",
  "Skia",
  "Snell Roundhand",
  "Tahoma",
  "Times",
  "Times New Roman",
  "Trattatello",
  "Trebuchet MS",
  "Verdana",
  "Zapfino",
])

const windowsFonts = new Set([
  // Source - https://stackoverflow.com/a/62755574
  // Posted by chris, modified by community. See post 'Timeline' for change history
  // Retrieved 2025-11-14, License - CC BY-SA 4.0
  "Aptos",
  "Arial",
  "Arial Black",
  "Bahnschrift",
  "Calibri",
  "Cambria",
  "Cambria Math",
  "Candara",
  "Comic Sans MS",
  "Consolas",
  "Constantia",
  "Corbel",
  "Courier New",
  "Ebrima",
  "Franklin Gothic Medium",
  "Gabriola",
  "Gadugi",
  "Georgia",
  "HoloLens MDL2 Assets",
  "Impact",
  "Ink Free",
  "Javanese Text",
  "Leelawadee UI",
  "Lucida Console",
  "Lucida Sans Unicode",
  "Malgun Gothic",
  "Marlett",
  "Microsoft Himalaya",
  "Microsoft JhengHei",
  "Microsoft New Tai Lue",
  "Microsoft PhagsPa",
  "Microsoft Sans Serif",
  "Microsoft Tai Le",
  "Microsoft YaHei",
  "Microsoft Yi Baiti",
  "MingLiU-ExtB",
  "Mongolian Baiti",
  "MS Gothic",
  "MV Boli",
  "Myanmar Text",
  "Nirmala UI",
  "Palatino Linotype",
  "Segoe MDL2 Assets",
  "Segoe Print",
  "Segoe Script",
  "Segoe UI",
  "Segoe UI Historic",
  "Segoe UI Emoji",
  "Segoe UI Symbol",
  "SimSun",
  "Sitka",
  "Sylfaen",
  "Symbol",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
  "Webdings",
  "Wingdings",
  "Yu Gothic",
])

export function getSystemFonts() {
  const os = getOS()
  if (os === "Windows") {
    return webSafeFonts.union(windowsFonts)
  }
  if (os === "MacOS") {
    return webSafeFonts.union(macFonts)
  }
  return webSafeFonts
}

const setFonts = (fonts: FontState[]): FontPluginStateEvent => ({
  type: "set_fonts",
  data: { fonts },
})

function getAllFonts(doc: Node, existingFonts: string[] = []): FontState[] {
  const existingFontName = new Set(existingFonts).union(getSystemFonts())
  const fonts: Set<string> = new Set()

  doc.descendants((node) => {
    const mark = node.marks.find((mark) => mark.type.name === "textStyle")
    const markFont = mark?.attrs.fontFamily
    const nodeFont = node.attrs.fontFamily
    fonts.add(markFont)
    fonts.add(nodeFont)
  })

  return existingFontName
    .union(fonts)
    .values()
    .filter(Boolean)
    .map((font) => ({ font, status: existingFontName.has(font) ? "loaded" : "pending" }) as const)
    .toArray()
}

function parseFontFace(name: string, cssText: string) {
  const css = parse(cssText)
  const fonts: FontFace[] = []
  for (let idx = 0; idx < css.stylesheet.rules.length; idx++) {
    const rule = css.stylesheet.rules[idx]
    const descriptor: Record<string, string> = {}
    let url = ""
    if (rule.type !== CssTypes.comment || rule.comment.trim() !== "latin") {
      continue
    }
    const fontRule = css.stylesheet.rules[idx + 1]
    if (fontRule.type !== CssTypes.fontFace) {
      continue
    }

    for (const decl of fontRule.declarations) {
      if (decl.type === CssTypes.comment) {
        continue
      }
      if (decl.property === "src") {
        url = decl.value
        continue
      }
      descriptor[descriptorMap[decl.property]] = decl.value
    }
    fonts.push(new FontFace(name, url, descriptor))
  }
  return fonts
}

async function loadGoogleFont(fontName: string, signal?: AbortSignal) {
  const weight = WEIGHT_MAP[fontName.split(" ").at(-1) ?? ""]
  let wght = [400, 700]
  let family = fontName

  if (weight) {
    family = fontName.split(" ").slice(0, -1).join(" ")
    wght.push(weight)
  }

  let finalWght = wght.toSorted((a, b) => a - b).map((w) => `0,${w}`)
  finalWght = finalWght.concat(wght.toSorted((a, b) => a - b).map((w) => `1,${w}`))

  try {
    const cssText = await ky("https://fonts.googleapis.com/css2", {
      searchParams: {
        family: `${family}:ital,wght@${finalWght.join(";")}`,
        display: "swap",
      },
      cache: "force-cache",
      retry: 0,
      signal,
    }).text()

    const fonts = parseFontFace(fontName, cssText)
    for (const font of fonts) {
      await font.load()
      document.fonts.add(font)
    }
  } catch {}
}

export const fontLoaderPlugin = new Plugin({
  key: fontLoaderPluginKey,
  state: {
    init(_, instance) {
      return getAllFonts(instance.doc)
    },
    apply(tr, old) {
      const event: FontPluginStateEvent | undefined = tr.getMeta(fontLoaderPluginKey)

      if (!event) {
        return getAllFonts(
          tr.doc,
          old.map((font) => font.font),
        )
      }

      switch (event.type) {
        case "set_fonts":
          return event.data.fonts
      }
    },
  },
  view(view) {
    const controller = new AbortController()
    const pluginView: PluginView = {
      update(view) {
        const fonts = fontLoaderPluginKey.getState(view.state) ?? []
        const pendingFonts = fonts.filter((font) => font.status === "pending").map((font) => font.font)
        if (pendingFonts.length === 0) {
          return
        }
        let tr = view.state.tr.setMeta(
          fontLoaderPluginKey,
          setFonts(fonts.map((font) => (pendingFonts.includes(font.font) ? { ...font, status: "loading" } : font))),
        )
        view.dispatch(tr)
        Promise.all(pendingFonts.map((font) => loadGoogleFont(font, controller.signal))).then(() => {
          let tr = view.state.tr.setMeta(
            fontLoaderPluginKey,
            setFonts(fonts.map((font) => (pendingFonts.includes(font.font) ? { ...font, status: "loaded" } : font))),
          )
          view.dispatch(tr)
        })
      },
      destroy() {
        controller.abort("view destroy")
      },
    }
    pluginView.update?.(view, view.state)
    return pluginView
  },
})
