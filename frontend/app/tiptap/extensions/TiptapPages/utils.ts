export function threeColumnHeaderFooter({ left, center, right }: any) {
  return (pageNumber: number, totalPages: number) => {
    const getValue = (val: any) =>
      typeof val === "function"
        ? val(pageNumber, totalPages)
        : val.replace("{page}", pageNumber).replace("{total}", totalPages)

    return `
      <div style="
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        align-items: center;
        width: 100%;
      ">
        <div style="text-align: left;">${getValue(left)}</div>
        <div style="text-align: center;">${getValue(center)}</div>
        <div style="text-align: right;">${getValue(right)}</div>
      </div>
    `
  }
}

const DPI = 96
const CM_PER_INCH = 2.54

function getDPI(): number {
  return typeof window !== "undefined" && window.devicePixelRatio ? Math.round(DPI * window.devicePixelRatio) : DPI
}

export function convertCmToPixels(cm: number, dpi: number = getDPI()): number {
  return (cm * dpi) / CM_PER_INCH
}

export const PAGE_FORMATS = {
  A4: {
    id: "A4",
    pageWidth: convertCmToPixels(21, 96),
    pageHeight: convertCmToPixels(29.7, 96),
    margins: {
      top: convertCmToPixels(2.5, 96),
      right: convertCmToPixels(2, 96),
      bottom: convertCmToPixels(2.5, 96),
      left: convertCmToPixels(2, 96),
    },
  },
  A3: {
    id: "A3",
    pageWidth: convertCmToPixels(29.7, 96),
    pageHeight: convertCmToPixels(42, 96),
    margins: {
      top: convertCmToPixels(2.5, 96),
      right: convertCmToPixels(2, 96),
      bottom: convertCmToPixels(2.5, 96),
      left: convertCmToPixels(2, 96),
    },
  },
  A5: {
    id: "A5",
    pageWidth: convertCmToPixels(14.8, 96),
    pageHeight: convertCmToPixels(21, 96),
    margins: {
      top: convertCmToPixels(2, 96),
      right: convertCmToPixels(1.5, 96),
      bottom: convertCmToPixels(2, 96),
      left: convertCmToPixels(1.5, 96),
    },
  },
  Letter: {
    id: "Letter",
    pageWidth: convertCmToPixels(21.59, 96),
    pageHeight: convertCmToPixels(27.94, 96),
    margins: {
      top: convertCmToPixels(2.54, 96),
      right: convertCmToPixels(2.54, 96),
      bottom: convertCmToPixels(2.54, 96),
      left: convertCmToPixels(2.54, 96),
    },
  },
  Legal: {
    id: "Legal",
    pageWidth: convertCmToPixels(21.59, 96),
    pageHeight: convertCmToPixels(35.56, 96),
    margins: {
      top: convertCmToPixels(2.54, 96),
      right: convertCmToPixels(2.54, 96),
      bottom: convertCmToPixels(2.54, 96),
      left: convertCmToPixels(2.54, 96),
    },
  },
  Tabloid: {
    id: "Tabloid",
    pageWidth: convertCmToPixels(27.94, 96),
    pageHeight: convertCmToPixels(43.18, 96),
    margins: {
      top: convertCmToPixels(2.54, 96),
      right: convertCmToPixels(2.54, 96),
      bottom: convertCmToPixels(2.54, 96),
      left: convertCmToPixels(2.54, 96),
    },
  },
}
