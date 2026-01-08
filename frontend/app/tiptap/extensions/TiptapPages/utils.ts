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
