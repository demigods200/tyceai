import { LevelFormat } from "docx"

const numbered = Array(3)
  .fill([LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN])
  .flat()
  .map((format, level) => ({
    level,
    format,
    text: `%${level + 1}.`,
  }))

const bullets = Array(3)
  .fill(["●", "○", "■"])
  .flat()
  .map((text, level) => ({
    level,
    format: LevelFormat.BULLET,
    text,
  }))

/** @type{import("docx").INumberingOptions} */
export const numbering = {
  config: [
    {
      reference: "1/a/i",
      levels: numbered,
    },
    {
      reference: "●/○/■",
      levels: bullets,
    },
  ],
}
