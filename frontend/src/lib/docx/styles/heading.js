import { ptToTwips } from "../utils"

/** @type{import("docx").IBaseParagraphStyleOptions} */
export const heading1 = {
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

/** @type{import("docx").IBaseParagraphStyleOptions} */
export const heading2 = {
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

/** @type{import("docx").IBaseParagraphStyleOptions} */
export const heading3 = {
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

/** @type{import("docx").IBaseParagraphStyleOptions} */
export const heading4 = {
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

/** @type{import("docx").IBaseParagraphStyleOptions} */
export const heading5 = {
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

/** @type{import("docx").IBaseParagraphStyleOptions} */
export const heading6 = {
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
