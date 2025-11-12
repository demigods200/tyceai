import { CssTypes, parse } from "@adobe/css-tools"
import type { Node } from "@tiptap/pm/model"
import { Plugin, PluginKey, type PluginView } from "@tiptap/pm/state"
import ky from "ky"

type FontState = { font: string; status: "pending" | "loading" | "loaded" }

const WEIGHT_MAP: Record<string, number> = { Light: 300, Medium: 500, SemiBold: 600, Bold: 700 }

type FontPluginStateEvent = {
  type: "set_fonts"
  data: { fonts: FontState[] }
}
const fontLoaderPluginKey = new PluginKey<FontState[]>("fontLoader")

const descriptorMap: Record<string, keyof Omit<FontFaceDescriptors, "display">> = {
  "font-style": "style",
  "font-weight": "weight",
  "unicode-range": "unicodeRange",
}

const setFonts = (fonts: FontState[]): FontPluginStateEvent => ({
  type: "set_fonts",
  data: { fonts },
})

function getAllFonts(doc: Node, existingFonts: FontState[] = []): FontState[] {
  const fonts: Set<string> = new Set()
  const existingFontName = existingFonts.map((font) => font.font)

  doc.descendants((node) => {
    const mark = node.marks.find((mark) => mark.type.name === "textStyle")
    const markFont = mark?.attrs.fontFamily
    const nodeFont = node.attrs.fontFamily
    if (markFont && !existingFontName.includes(markFont)) {
      fonts.add(markFont)
    }
    if (nodeFont && !existingFontName.includes(nodeFont)) {
      fonts.add(nodeFont)
    }
  })

  return existingFonts.concat(
    fonts
      .values()
      .map((font) => ({ font, status: "pending" as const }))
      .toArray(),
  )
}

function parseFontFace(name: string, cssText: string) {
  const css = parse(cssText)
  const fonts: FontFace[] = []
  for (const rule of css.stylesheet.rules) {
    if (rule.type !== CssTypes.fontFace) {
      continue
    }
    const descriptor: FontFaceDescriptors = {}
    let url = ""
    for (const decl of rule.declarations) {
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

  const cssText = await ky("https://fonts.googleapis.com/css2", {
    searchParams: {
      family: `${family}:ital,wght@${finalWght.join(";")}`,
    },
    cache: "force-cache",
    signal,
  }).text()

  const fonts = parseFontFace(fontName, cssText)

  for (const font of fonts) {
    await font.load()
    document.fonts.add(font)
  }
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
        return getAllFonts(tr.doc, old)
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
        controller.abort()
      },
    }
    pluginView.update?.(view, view.state)
    return pluginView
  },
})
