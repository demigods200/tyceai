import { useRef } from "react"
import { IconCaretUpFilled } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { cmToPixels, cmToPoints, ptToCentimeters, ptToPixels, pxToPoints } from "@/lib/docx/utils"
import { cn } from "@/lib/utils"
import { Separator } from "../ui/separator"

export default function Ruler() {
  const { editor } = useCurrentEditor()
  const guideRef = useRef<HTMLDivElement>(null)
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const hangingRef = useRef<HTMLDivElement>(null)

  if (!editor) {
    return null
  }

  const { $anchor } = editor.state.selection
  const node = $anchor.node($anchor.depth)
  const parentNode = $anchor.node($anchor.depth - 1)

  // do not allow changing indentation if inside table
  const isTable = editor.isActive("table")

  const { marginLeft, marginRight, pageWidth } = editor.state.doc.firstChild?.attrs ?? {} // in cms
  let firstLineIndent = 0,
    leftIndent = 0,
    rightIndent = 0 // in pts

  if (["paragraph", "heading"].includes(node.type.name)) {
    ;({ firstLineIndent = 0, leftIndent = 0, rightIndent = 0 } = node.attrs)
    // for paragraph and heading firstLineIndent is relative to leftIndent
    firstLineIndent += leftIndent
  }

  if (parentNode?.type.name === "listItem") {
    // list items needs special care for first line and left indent
    ;({ absoluteFirstLineIndent: firstLineIndent, absoluteLeftIndent: leftIndent /* rightIndent */ } = parentNode.attrs)
  }

  // We increment by 0.25
  const stopWidth = 0.25 // in cm

  const stops = Math.floor(pageWidth / stopWidth)
  const leftMarginBoundary = Math.floor(marginLeft / stopWidth)
  const rightMarginBoundary = Math.floor(marginRight / stopWidth)

  // This calculate where the hints in ruler should be
  const leftIndentBoundary = leftMarginBoundary + Math.round(ptToCentimeters(leftIndent) / stopWidth)
  const firstLineIndentBoundary = leftMarginBoundary + Math.round(ptToCentimeters(firstLineIndent) / stopWidth)
  const rightIndentBoundary = rightMarginBoundary + Math.round(ptToCentimeters(rightIndent) / stopWidth)

  return (
    <div className="w-full bg-[#F6F7F8]">
      <div className="w-min relative mx-auto">
        <div style={{ width: cmToPixels(pageWidth), WebkitUserSelect: "none" }}>
          {/* Ruler */}
          <div
            className="flex pt-1 overflow-hidden items-end relative select-none"
            style={{ gap: cmToPixels(stopWidth) - 1 }}>
            {Array.from({ length: stops })
              .fill(null)
              .map((_, idx) => (
                <div
                  className="flex w-[1px] flex-col relative h-5 justify-end items-center pointer-events-none tabular-nums"
                  key={idx}>
                  {(idx + 6) % (1 / stopWidth) === 0 && idx !== leftMarginBoundary && (
                    <span className="absolute top-0 z-10 text-[10px]">
                      {Math.ceil(
                        idx < leftMarginBoundary
                          ? (leftMarginBoundary - idx) * stopWidth
                          : (idx - leftMarginBoundary) * stopWidth,
                      )}
                    </span>
                  )}
                  <Separator
                    className={cn("-translate-x-full", idx % (1 / stopWidth) === 0 ? "h-4" : "h-1.5")}
                    orientation="vertical"></Separator>
                </div>
              ))}

            {/* First Line Indent Start */}
            <div
              ref={hangingRef}
              className={cn(
                "absolute z-1 h-1 bg-blue-500 w-2.5 top-[55%] -translate-x-1/2 rounded-[1px] cursor-ew-resize select-none",
                isTable && "hidden",
              )}
              style={{
                left: cmToPixels(firstLineIndentBoundary * stopWidth) - 1,
              }}
              onMouseDown={function (e) {
                e.stopPropagation()
                const startX = e.clientX
                const startLeft = cmToPixels(firstLineIndentBoundary * stopWidth)
                let newPosition = startLeft

                guideRef.current!.style.left = startLeft - 1.05 + "px"
                guideRef.current!.style.display = "block"

                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const deltaX = moveEvent.clientX - startX
                  newPosition = Math.round((startLeft + deltaX) / cmToPixels(stopWidth)) * cmToPixels(stopWidth)

                  // updating position of ui elements
                  hangingRef.current!.style.left = newPosition - 0.5 + "px"
                  guideRef.current!.style.left = newPosition - 1.05 + "px"
                }

                const handleMouseUp = () => {
                  guideRef.current!.style.display = "none"
                  guideRef.current!.style.left = ""
                  if (editor.isEditable) {
                    let newIndent = pxToPoints(newPosition) - cmToPoints(marginLeft)
                    if (parentNode?.type.name === "listItem") {
                      newIndent -= firstLineIndent - parentNode.attrs.firstLineIndent
                    } else {
                      newIndent -= leftIndent
                    }
                    editor.chain().focus().setIndent({ firstLineIndent: newIndent }).run()
                  }
                  document.removeEventListener("mousemove", handleMouseMove)
                  document.removeEventListener("mouseup", handleMouseUp)
                }

                document.addEventListener("mousemove", handleMouseMove)
                document.addEventListener("mouseup", handleMouseUp)
              }}></div>
            {/* First Line Indent End */}

            {/* Left Indent Start */}
            <div
              ref={leftRef}
              className={cn(
                "absolute translate-y-1/4 -translate-x-1/2 cursor-ew-resize select-none",
                isTable && "hidden",
              )}
              style={{
                left: cmToPixels(leftIndentBoundary * stopWidth) - 0.75,
              }}
              onMouseDown={function (e) {
                e.stopPropagation()
                const startX = e.clientX
                const startLeft = cmToPixels(leftIndentBoundary * stopWidth)
                const startHanging = cmToPixels(firstLineIndentBoundary * stopWidth)
                let newPosition = startLeft
                let hangingNewPos = startHanging

                guideRef.current!.style.left = startLeft + 1.05 + "px"
                guideRef.current!.style.display = "block"

                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const deltaX = moveEvent.clientX - startX
                  newPosition = Math.max(
                    0,
                    Math.round((startLeft + deltaX) / cmToPixels(stopWidth)) * cmToPixels(stopWidth),
                  )
                  // when adjusting left indent you also need to update first line indent
                  hangingNewPos = Math.max(
                    0,
                    Math.round((startHanging + deltaX) / cmToPixels(stopWidth)) * cmToPixels(stopWidth),
                  )
                  if (parentNode?.type.name === "listItem") {
                    hangingNewPos = newPosition - ptToPixels(leftIndent) + ptToPixels(firstLineIndent)
                  }

                  // updating position of ui elements
                  hangingRef.current!.style.left = hangingNewPos - 1 + "px"
                  leftRef.current!.style.left = newPosition - 0.75 + "px"
                  guideRef.current!.style.left = newPosition - 1 + "px"
                }

                const handleMouseUp = () => {
                  guideRef.current!.style.display = "none"
                  guideRef.current!.style.left = ""
                  if (editor.isEditable) {
                    let newIndent = pxToPoints(newPosition) - cmToPoints(marginLeft)
                    let hangingPos: number | undefined = undefined
                    if (parentNode?.type.name === "listItem") {
                      newIndent -= leftIndent - parentNode.attrs.leftIndent
                      hangingPos = pxToPoints(hangingNewPos) - cmToPoints(marginLeft)
                      hangingPos -= firstLineIndent - parentNode.attrs.firstLineIndent
                    }
                    editor.chain().focus().setIndent({ leftIndent: newIndent, firstLineIndent: hangingPos }).run()
                  }
                  document.removeEventListener("mousemove", handleMouseMove)
                  document.removeEventListener("mouseup", handleMouseUp)
                }

                document.addEventListener("mousemove", handleMouseMove)
                document.addEventListener("mouseup", handleMouseUp)
              }}>
              <IconCaretUpFilled className="rotate-180 text-blue-500 fill-blue-500" size={16} />
            </div>
            {/* Left Indent End */}

            {/* Right Indent Start */}
            <div
              ref={rightRef}
              className={cn(
                "absolute translate-y-1/4 translate-x-1/2 cursor-ew-resize select-none",
                isTable && "hidden",
              )}
              style={{
                right: cmToPixels(rightIndentBoundary * stopWidth) + 0.75,
              }}
              onMouseDown={function (e) {
                e.stopPropagation()
                const startX = e.clientX
                const startRight = cmToPixels(rightIndentBoundary * stopWidth)
                let newPosition = startRight

                guideRef.current!.style.right = startRight + 1.05 + "px"
                guideRef.current!.style.display = "block"

                const handleMouseMove = (moveEvent: MouseEvent) => {
                  const deltaX = startX - moveEvent.clientX
                  newPosition = Math.max(
                    0,
                    Math.round((startRight + deltaX) / cmToPixels(stopWidth)) * cmToPixels(stopWidth),
                  )

                  // updating position of ui elements
                  rightRef.current!.style.right = newPosition + 0.75 + "px"
                  guideRef.current!.style.right = newPosition + 1.05 + "px"
                }

                const handleMouseUp = () => {
                  guideRef.current!.style.display = "none"
                  guideRef.current!.style.right = ""
                  if (editor.isEditable) {
                    const newIndent = pxToPoints(newPosition) - cmToPoints(marginRight)
                    editor.chain().focus().setIndent({ rightIndent: newIndent }).run()
                  }
                  document.removeEventListener("mousemove", handleMouseMove)
                  document.removeEventListener("mouseup", handleMouseUp)
                }

                document.addEventListener("mousemove", handleMouseMove)
                document.addEventListener("mouseup", handleMouseUp)
              }}>
              <IconCaretUpFilled className="rotate-180 text-blue-500 fill-blue-500" size={16} />
            </div>
            {/* Right Indent End */}
          </div>
        </div>
        {/* Guide (only shown while adjusting indentation) */}
        <Separator
          ref={guideRef}
          orientation="vertical"
          className="absolute h-screen bg-primary translate-x-full z-[1]"
          style={{ display: "none" }}
        />
      </div>
    </div>
  )
}
