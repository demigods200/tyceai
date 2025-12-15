import type { Writeable } from "@/types/utils"
import type { Node } from "@tiptap/pm/model"
import { LevelFormat, type INumberingOptions, type IRunStylePropertiesOptions } from "docx"

type Format = (typeof LevelFormat)[keyof typeof LevelFormat]

const typeToFormatMap: Record<string, Format> = {
  none: "none",
  disc: "bullet",
  circle: "bullet",
  square: "bullet",
  decimal: "decimal",
  "decimal-leading-zero": "decimalZero",
  "lower-alpha": "lowerLetter",
  "lower-roman": "lowerRoman",
  "upper-alpha": "upperLetter",
  "upper-roman": "upperRoman",
}

const typeToTextMap: Record<string, string> = {
  disc: "",
  circle: "o",
  square: "",
  decimal: "%{}.",
  "decimal-leading-zero": "%{}.",
  "lower-alpha": "%{}.",
  "lower-roman": "%{}.",
  "upper-alpha": "%{}.",
  "upper-roman": "%{}.",
}

const typeToStyleMap: Record<string, IRunStylePropertiesOptions> = {
  disc: {
    font: {
      ascii: "Symbol",
      hAnsi: "Symbol",
      hint: "default",
    },
  },
  circle: {
    font: {
      ascii: "Courier New",
      hAnsi: "Courier New",
      hint: "default",
    },
  },
  square: {
    font: {
      ascii: "Wingdings",
      hAnsi: "Wingdings",
      hint: "default",
    },
  },
}

export function createNumbering(doc: Node): INumberingOptions {
  const config: Writeable<INumberingOptions>["config"] = []

  doc.descendants((node, pos) => {
    if (node.type.name == "orderedList" || node.type.name === "bulletList") {
      const start = node.attrs.start
      let runStyle = typeToStyleMap[node.attrs.type]
      let format = typeToFormatMap[node.attrs.type]
      let text = typeToTextMap[node.attrs.type]

      if (node.attrs.type === "none") {
        return true
      }

      if (!node.attrs.type) {
        if (node.type.name === "orderedList") {
          format = LevelFormat.DECIMAL
          text = typeToTextMap.decimal
        } else {
          format = LevelFormat.BULLET
          text = typeToTextMap.disc
          runStyle = typeToStyleMap.disc
        }
      }

      if (node.type.name === "orderedList") {
        const paraAttr = node.child(0).children[0].attrs ?? {}
        const span = node.child(0)?.children[0]?.children[0]?.marks.find((mark) => mark.type.name === "textStyle")
        const marks = new Set(node.child(0)?.children[0]?.children[0]?.marks.map((mark) => mark.type.name) ?? [])
        const spanAttr = span?.attrs ?? {}
        let { color = paraAttr.color, fontSize = paraAttr.fontSize, fontFamily = paraAttr.fontFamily } = spanAttr
        runStyle = {
          color: color || undefined,
          font: fontFamily,
          size: fontSize ? fontSize * 2 : undefined,
          bold: marks.has("bold") || undefined,
          italics: marks.has("italic") || undefined,
          underline: marks.has("underline")
            ? {
                type: "single",
                color,
              }
            : undefined,
          strike: marks.has("strike") || undefined,
          subScript: marks.has("subscript") || undefined,
          superScript: marks.has("superscript") || undefined,
        }
      }

      let ref: string = ""
      const $node = doc.resolve(pos)
      let depth = $node.depth
      while (depth > 1) {
        const n = $node.node(depth)
        if (n && ["orderedList", "bulletList"].includes(n.type.name)) {
          ref = n.attrs.id
        }
        depth--
      }

      const level = ($node.depth - 1) / 2
      text = text.replace("{}", String(level + 1))

      let existingRef = config.find((num) => num.reference === ref)
      const existingLvl = existingRef?.levels[level]

      if (!existingRef) {
        config.push({ levels: [], reference: node.attrs.id })
        existingRef = config.at(-1)!
      }

      if (existingLvl?.format === format && existingLvl?.text === text) {
        return true
      }

      existingRef.levels.push({ level, start, format, text, style: { run: runStyle } })
    }

    return true
  })

  return {
    config,
  }
}
