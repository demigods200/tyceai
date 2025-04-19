import { useRef } from "react"
import { IconCaretUpFilled } from "@tabler/icons-react"
import { useCurrentEditor } from "@tiptap/react"

import { cn } from "@/lib/utils"
import { Separator } from "../ui/separator"

export default function Ruler() {
  const { editor } = useCurrentEditor()
  const pageWidth = editor.state.doc.firstChild.attrs.pageWidth
  let marginLeft = editor.state.doc.firstChild.attrs.marginLeft
  const marginRight = editor.state.doc.firstChild.attrs.marginRight
  const guideRef = useRef(null)
  const leftArrowRef = useRef(null)
  marginLeft += 10 - (marginLeft % 10)
  const resolvedPos = editor.state.selection.$anchor
  let nodeType = resolvedPos.parent.type.name
  if (resolvedPos.node(resolvedPos.depth - 1)?.type.name === "listItem") {
    nodeType = "listItem"
  }
  let { leftIndent = 0, rightIndent = 0 } = editor.isActive() ? editor.getAttributes(nodeType) : {}
  for (let depth = resolvedPos.depth; depth > 1; depth--) {
    leftIndent += resolvedPos.node(depth - 2)?.attrs?.leftIndent ?? 0
  }
  const oldLeftIndent = editor.getAttributes(nodeType)?.leftIndent ?? 0

  const breakingPoint = marginLeft / 10
  const breakingMeasure = (breakingPoint - 2) / 4

  return (
    <div className="w-min relative">
      <div style={{ width: pageWidth, WebkitUserSelect: "none" }}>
        <div className="flex gap-2.5 pt-2 overflow-hidden items-end relative select-none">
          {new Array(82).fill(null).map((_, idx) => (
            <div className="flex flex-col relative h-5 justify-end pointer-events-none" key={idx}>
              {(idx - 2) % 4 === 0 && idx !== breakingPoint && (
                <span className="absolute top-0 z-10 text-xs -translate-x-1/2">
                  {idx < breakingPoint
                    ? (breakingMeasure - idx + 4 + breakingMeasure - 2) / 4 + 1
                    : (idx - 2) / 4 - breakingMeasure}
                </span>
              )}
              <Separator
                className={cn(idx % 4 === 0 ? "h-4" : "h-1.5", marginLeft === 10 * idx && "bg-red-300")}
                orientation="vertical"></Separator>
            </div>
          ))}
          <div
            ref={leftArrowRef}
            className="absolute -translate-x-1/2 cursor-ew-resize select-none"
            style={{
              left: Number.isNaN(marginLeft + leftIndent) ? 0 : marginLeft + leftIndent,
              WebkitUserSelect: "none",
            }}
            onMouseDown={function (e) {
              e.stopPropagation()
              const startX = e.clientX
              const startLeft = marginLeft + (leftIndent || 0)
              let newPosition = startLeft
              guideRef.current.style.display = "block"

              const handleMouseMove = (moveEvent) => {
                const deltaX = moveEvent.clientX - startX
                newPosition = Math.max(0, Math.round((startLeft + deltaX) / 10) * 10)
                leftArrowRef.current.style.left = newPosition + "px"
                guideRef.current.style.left = newPosition + "px"
              }

              const handleMouseUp = () => {
                guideRef.current.style.display = "none"
                if (editor.isEditable) {
                  const newIndent = startLeft - newPosition
                  editor
                    .chain()
                    .focus()
                    .setIndent({ leftIndent: oldLeftIndent - newIndent })
                    .run()
                }
                document.removeEventListener("mousemove", handleMouseMove)
                document.removeEventListener("mouseup", handleMouseUp)
              }

              document.addEventListener("mousemove", handleMouseMove)
              document.addEventListener("mouseup", handleMouseUp)
            }}>
            <IconCaretUpFilled className="rotate-180 text-blue-500 fill-blue-500" size={10} />
          </div>
        </div>
      </div>
      <Separator
        ref={guideRef}
        orientation="vertical"
        className="absolute h-screen bg-primary"
        style={{ display: "none" }}
      />
    </div>
  )
}
