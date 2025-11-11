import { useRef } from "react"
import { IconCaretUpFilled } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { cmToPixels, cmToPoints, ptToPixels, pxToCentimeters, pxToPoints } from "@/lib/docx/utils"
import { cn } from "@/lib/utils"
import { Separator } from "../ui/separator"

export default function Ruler() {
  const { editor } = useCurrentEditor()
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const hangingRef = useRef<HTMLDivElement>(null)

  const { pageWidth, marginLeft, marginRight, firstLineIndent, leftIndent, rightIndent, isTable, isEditable } =
    useEditorState({
      editor,
      selector({ editor }) {
        if (!editor) {
          return { firstLineIndent: 0, leftIndent: 0, rightIndent: 0, isEditable: false }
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
          ;({ absoluteFirstLineIndent: firstLineIndent, absoluteLeftIndent: leftIndent } = parentNode.attrs)
        }
        return {
          pageWidth,
          marginLeft,
          marginRight,
          leftIndent,
          firstLineIndent,
          rightIndent,
          isTable,
          isEditable: editor.isEditable,
        }
      },
    }) ?? { firstLineIndent: 0, rightIndent: 0, leftIndent: 0, isEditable: false }

  if (!editor || !isEditable) {
    return null
  }

  // We increment by 0.25
  const stopWidth = 0.25 // in cm
  const stops = Math.floor(pageWidth / stopWidth) * 1.5

  const rulerStart = 10 // in cm
  const leftBoundary = (rulerStart + 1) / stopWidth

  /**
   * @returns Cms
   */
  function toStopPoint(x: number) {
    const diff = pxToCentimeters(x) % stopWidth
    return pxToCentimeters(x) - diff
  }

  return (
    <div className="w-full bg-[#F6F7F8]">
      <div
        className="w-min relative mx-auto overflow-y-visible overflow-x-clip select-none"
        style={{ width: cmToPixels(pageWidth) }}>
        {/* Ruler */}
        <ul
          className="ruler"
          style={{
            marginLeft: `${marginLeft - rulerStart}cm`,
            // @ts-expect-error css variable
            "--counter-start": Math.ceil(leftBoundary / 4),
          }}>
          {Array.from({ length: stops + 1 })
            .fill(null)
            .map((_, idx) => (
              <li
                className="stop"
                data-negative={idx < leftBoundary || undefined}
                data-zero={idx === leftBoundary - 4 || undefined}
                data-positive={idx >= leftBoundary || undefined}
                key={idx}
              />
            ))}
        </ul>
        <div>
          {/* First Line Indent Start */}
          <div
            ref={hangingRef}
            tabIndex={0}
            className={cn(
              "group absolute h-1 bg-blue-500 w-2.5 top-[55%] -translate-x-1/2 rounded-[1px] cursor-ew-resize select-none z-1",
              isTable && "hidden",
            )}
            style={{
              left: cmToPixels(marginLeft) + ptToPixels(firstLineIndent),
            }}
            onMouseDown={function (e) {
              e.stopPropagation()
              const startX = toStopPoint(e.clientX)
              const startLeft = cmToPixels(marginLeft) + ptToPixels(firstLineIndent)
              let newPosition = startLeft
              document.body.style.cursor = "ew-resize"

              const handleMouseMove = (moveEvent: MouseEvent) => {
                const deltaX = toStopPoint(moveEvent.clientX) - startX
                const tempPos = Math.max(0, toStopPoint(startLeft) + deltaX)

                newPosition = cmToPixels(tempPos) + 1.5
                // updating position of ui elements
                hangingRef.current!.style.left = newPosition + "px"
              }

              const handleMouseUp = () => {
                document.body.style.cursor = ""
                if (editor.isEditable) {
                  let newIndent = pxToPoints(newPosition) - cmToPoints(marginLeft)

                  const { $anchor } = editor.state.selection
                  const parentNode = $anchor.node($anchor.depth - 1)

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
            }}>
            <Separator
              orientation="vertical"
              className="hidden absolute left-1/2 top-full h-screen bg-primary -translate-x-1/2 z-1 pointer-events-none mt-2 group-focus-within:block"
            />
          </div>
          {/* First Line Indent End */}

          {/* Left Indent Start */}
          <div
            ref={leftRef}
            tabIndex={0}
            className={cn(
              "group absolute -translate-x-1/2 cursor-ew-resize select-none z-1 -mt-2",
              isTable && "hidden",
            )}
            style={{
              left: cmToPixels(marginLeft) + ptToPixels(leftIndent),
            }}
            onMouseDown={function (e) {
              e.stopPropagation()
              const startX = toStopPoint(e.clientX)
              const startLeft = cmToPixels(marginLeft) + ptToPixels(leftIndent)
              const startHanging = cmToPixels(marginLeft) + ptToPixels(firstLineIndent)
              let newPosition = startLeft
              let hangingNewPos = startHanging
              document.body.style.cursor = "ew-resize"

              const handleMouseMove = (moveEvent: MouseEvent) => {
                const deltaX = toStopPoint(moveEvent.clientX) - startX
                const tempPos = Math.max(0, toStopPoint(startLeft) + deltaX)
                newPosition = cmToPixels(tempPos) + 2
                // when adjusting left indent you also need to update first line indent
                hangingNewPos = cmToPixels(Math.max(0, toStopPoint(startHanging) + deltaX)) + 2

                const { $anchor } = editor.state.selection
                const parentNode = $anchor.node($anchor.depth - 1)

                if (parentNode?.type.name === "listItem") {
                  hangingNewPos = newPosition - ptToPixels(leftIndent) + ptToPixels(firstLineIndent)
                }

                // updating position of ui elements
                hangingRef.current!.style.left = hangingNewPos + "px"
                leftRef.current!.style.left = newPosition + "px"
              }

              const handleMouseUp = () => {
                document.body.style.cursor = ""
                if (editor.isEditable) {
                  let newIndent = pxToPoints(newPosition) - cmToPoints(marginLeft)
                  let hangingPos: number | undefined = undefined

                  const { $anchor } = editor.state.selection
                  const parentNode = $anchor.node($anchor.depth - 1)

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
            <IconCaretUpFilled
              className="rotate-180 text-blue-500 fill-blue-500 pointer-events-none scale-200"
              size={8}
              preserveAspectRatio="none"
            />
            <Separator
              orientation="vertical"
              className="hidden absolute left-1/2 h-screen bg-primary -translate-x-1/2 z-1 pointer-events-none group-focus-within:block"
            />
          </div>
          {/* Left Indent End */}

          {/* Right Indent Start */}
          <div
            ref={rightRef}
            tabIndex={0}
            className={cn(
              "group absolute -translate-y-3/4 translate-x-1/2 cursor-ew-resize select-none z-50",
              isTable && "hidden",
            )}
            style={{
              right: cmToPixels(marginRight) + ptToPixels(rightIndent),
            }}
            onMouseDown={function (e) {
              e.stopPropagation()
              const startX = toStopPoint(e.clientX)
              const startRight = cmToPixels(marginRight) + ptToPixels(rightIndent)
              document.body.style.cursor = "ew-resize"
              let newPosition = startRight

              const handleMouseMove = (moveEvent: MouseEvent) => {
                const deltaX = startX - toStopPoint(moveEvent.clientX)
                const tempPos = Math.max(0, toStopPoint(startRight) + deltaX)
                newPosition = cmToPixels(tempPos) - 1 // 1px for guide line width

                // updating position of ui elements
                rightRef.current!.style.right = newPosition + "px"
              }

              const handleMouseUp = () => {
                document.body.style.cursor = ""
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
            <Separator
              orientation="vertical"
              className="hidden absolute left-1/2 h-screen bg-primary -translate-x-1/2 z-1 pointer-events-none group-focus-within:block -mt-1"
            />
          </div>
          {/* Right Indent End */}
        </div>
      </div>
    </div>
  )
}
