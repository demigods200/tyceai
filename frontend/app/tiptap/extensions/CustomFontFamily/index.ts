import FontFamily from "@tiptap/extension-font-family"
import type { Node } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"

const WEIGHT_MAP: Record<string, number> = { Medium: 500, SemiBold: 600, Bold: 700 }

async function loadGoogleFont(fontName: string, signal?: AbortSignal) {
  const weight = WEIGHT_MAP[fontName.split(" ").at(-1) ?? ""]
  let wght = [400, 700]
  if (weight) {
    fontName = fontName.split(" ").slice(0, -1).join(" ")
    wght.push(weight)
  }
  let finalWght = wght.toSorted((a, b) => a - b).map((w) => `0,${w}`)
  finalWght = finalWght.concat(wght.toSorted((a, b) => a - b).map((w) => `1,${w}`))
  const family = fontName.replace(/ /g, "+")
  const cssUrl = `https://fonts.googleapis.com/css2?family=${family}:ital,wght@${finalWght.join(";")}`
  const cssText = await fetch(cssUrl, { signal }).then((r) => r.text())
  const fontMatches = [
    ...cssText.matchAll(/url\((https:[^)]*\.woff2)\).*?font-style: (normal|italic);.*?font-weight: (\d+)/gs),
  ]
  for (const [, url, style, weight] of fontMatches) {
    const font = new FontFace(fontName, `url(${url})`, { style, weight })
    await font.load()
    document.fonts.add(font)
  }
}

type FontState = { font: string; status: "pending" | "loading" | "loaded" }

const CustomFontFamily = FontFamily.extend({
  addOptions() {
    return {
      types: ["textStyle"],
    }
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontFamily: {
            default: null,
            parseHTML(element) {
              const fontFamily = element.style.fontFamily

              if (!fontFamily && element.parentElement) {
                return this.parseHTML?.(element.parentElement)
              }

              return fontFamily?.replace(/['"]/g, "")?.split(", ")?.at(0)?.trim()
            },
            renderHTML: ({ fontFamily }) => {
              if (!fontFamily) {
                return {}
              }

              return {
                style: `font-family: ${fontFamily}`,
              }
            },
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      setFontFamily(fontFamily) {
        return ({ chain }) => chain().setTextStyleAndAttr({ fontFamily }).run()
      },
      unsetFontFamily() {
        return ({ chain }) => chain().unsetTextStyleAndAttr(["fontFamily"]).run()
      },
    }
  },

  addProseMirrorPlugins() {
    const fontLoaderKey = new PluginKey<FontState[]>("fontLoader")
    return [
      new Plugin({
        key: fontLoaderKey,
        state: {
          init(_, instance) {
            return getAllFonts(instance.doc)
          },
          apply(tr, val) {
            const event: FontPluginStateEvent | undefined = tr.getMeta(fontLoaderKey)

            if (!event) {
              return val
            }

            switch (event.type) {
              case "set_fonts":
                return event.data.fonts
            }
          },
        },
        view() {
          const controller = new AbortController()
          return {
            update(view) {
              const fonts = fontLoaderKey.getState(view.state) ?? []
              const pendingFonts = fonts.filter((font) => font.status === "pending").map((font) => font.font)
              if (pendingFonts.length === 0) {
                return
              }
              let tr = view.state.tr.setMeta(
                fontLoaderKey,
                setFonts(
                  fonts.map((font) => (pendingFonts.includes(font.font) ? { ...font, status: "loading" } : font)),
                ),
              )
              view.dispatch(tr)
              Promise.all(pendingFonts.map((font) => loadGoogleFont(font, controller.signal))).then(() => {
                let tr = view.state.tr.setMeta(
                  fontLoaderKey,
                  setFonts(
                    fonts.map((font) => (pendingFonts.includes(font.font) ? { ...font, status: "loading" } : font)),
                  ),
                )
                view.dispatch(tr)
              })
            },
            destroy() {
              controller.abort()
            },
          }
        },
      }),
    ]
  },
})

type FontPluginStateEvent = {
  type: "set_fonts"
  data: { fonts: FontState[] }
}

const setFonts = (fonts: FontState[]): FontPluginStateEvent => ({
  type: "set_fonts",
  data: { fonts },
})

function getAllFonts(doc: Node): FontState[] {
  const fonts: Set<string> = new Set()
  doc.descendants((node) => {
    const mark = node.marks.find((mark) => mark.type.name === "textStyle")
    fonts.add(mark?.attrs.fontFamily)
    fonts.add(node.attrs.fontFamily)
  })

  return Array.from(fonts)
    .filter(Boolean)
    .map((font) => ({ font, status: "pending" }))
}

export default CustomFontFamily
