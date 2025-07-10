import type { IBaseParagraphStyleOptions } from "docx"

import { ptToTwips } from "../utils"

export const heading1: IBaseParagraphStyleOptions = {
  run: {
    size: "20pt",
    color: "000000",
  },
  paragraph: {
    spacing: {
      before: ptToTwips(10),
      after: ptToTwips(6),
      lineRule: "exact",
    },
  },
}

export const heading2: IBaseParagraphStyleOptions = {
  basedOn: "heading1",
  run: {
    size: "16pt",
  },
  paragraph: {
    spacing: {
      before: ptToTwips(18),
      after: ptToTwips(6),
    },
  },
}

export const heading3: IBaseParagraphStyleOptions = {
  basedOn: "heading2",
  run: {
    size: "14pt",
  },
  paragraph: {
    spacing: {
      before: ptToTwips(16),
      after: ptToTwips(4),
    },
  },
}

export const heading4: IBaseParagraphStyleOptions = {
  basedOn: "heading3",
  run: {
    size: "12pt",
  },
  paragraph: {
    spacing: {
      before: ptToTwips(14),
      after: ptToTwips(4),
    },
  },
}

export const heading5: IBaseParagraphStyleOptions = {
  basedOn: "heading4",
  run: {
    size: "11pt",
  },
  paragraph: {
    spacing: {
      before: ptToTwips(12),
      after: ptToTwips(4),
    },
  },
}

export const heading6: IBaseParagraphStyleOptions = {
  basedOn: "heading5",
  run: {
    italics: true,
  },
  paragraph: {
    spacing: {
      before: ptToTwips(12),
      after: ptToTwips(4),
    },
  },
}
