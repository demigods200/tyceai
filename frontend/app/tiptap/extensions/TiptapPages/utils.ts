import { cmToPixels } from "@/lib/docx/utils"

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

export const PAGE_FORMATS = {
  A4: {
    id: "A4",
    pageWidth: cmToPixels(21),
    pageHeight: cmToPixels(29.7),
    marginTop: cmToPixels(2.5),
    marginRight: cmToPixels(2),
    marginBottom: cmToPixels(2.5),
    marginLeft: cmToPixels(2),
  },
  A3: {
    id: "A3",
    pageWidth: cmToPixels(29.7),
    pageHeight: cmToPixels(42),
    marginTop: cmToPixels(2.5),
    marginRight: cmToPixels(2),
    marginBottom: cmToPixels(2.5),
    marginLeft: cmToPixels(2),
  },
  A5: {
    id: "A5",
    pageWidth: cmToPixels(14.8),
    pageHeight: cmToPixels(21),
    marginTop: cmToPixels(2),
    marginRight: cmToPixels(1.5),
    marginBottom: cmToPixels(2),
    marginLeft: cmToPixels(1.5),
  },
  Letter: {
    id: "Letter",
    pageWidth: cmToPixels(21.59),
    pageHeight: cmToPixels(27.94),
    marginTop: cmToPixels(2.54),
    marginRight: cmToPixels(2.54),
    marginBottom: cmToPixels(2.54),
    marginLeft: cmToPixels(2.54),
  },
  Legal: {
    id: "Legal",
    pageWidth: cmToPixels(21.59),
    pageHeight: cmToPixels(35.56),
    marginTop: cmToPixels(2.54),
    marginRight: cmToPixels(2.54),
    marginBottom: cmToPixels(2.54),
    marginLeft: cmToPixels(2.54),
  },
  Tabloid: {
    id: "Tabloid",
    pageWidth: cmToPixels(27.94),
    pageHeight: cmToPixels(43.18),
    marginTop: cmToPixels(2.54),
    marginRight: cmToPixels(2.54),
    marginBottom: cmToPixels(2.54),
    marginLeft: cmToPixels(2.54),
  },
}
