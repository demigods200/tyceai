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
  let parentList: Node | undefined
  const config: Writeable<INumberingOptions>["config"] = []

  doc.descendants((node, pos) => {
    if (doc.resolve(pos).depth === 1) {
      parentList = undefined
    }

    if (node?.type.name == "tableCell") {
      parentList = undefined
    }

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
          runStyle = typeToStyleMap.decimal
        } else {
          format = LevelFormat.BULLET
          text = typeToTextMap.disc
          runStyle = typeToStyleMap.disc
        }
      }

      if (!parentList) {
        config.push({ levels: [], reference: node.attrs.id })
      }

      const level = config.at(-1)?.levels.length ?? 0
      text = text.replace("{}", String(level + 1))
      config.at(-1)?.levels.push({ level, start, format, text, style: { run: runStyle } })
      parentList = node
    }

    return true
  })

  return {
    config,
  }
}
