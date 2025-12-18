import { useRef } from "react"
import { IconCaretUpFilled } from "@tabler/icons-react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { cmToPixels, cmToPoints, ptToPixels, pxToCentimeters } from "@/lib/docx/utils"
import { cn } from "@/lib/utils"
import { Separator } from "../ui/separator"

// We increment indentation by 0.25
const stopWidth = 0.25 // in cm
const rulerStart = 10 // in cm

/**
 * @returns Cms
 */
function toStopPoint(x: number) {
  const diff = pxToCentimeters(x) % stopWidth
  return pxToCentimeters(x) - diff
}

type Props = {
  /**
   * @param {number} delta changed value delta in cms
   */
  onMouseUp: (delta: number) => void
  /**
   * @param {number} delta changed value delta in cms
   */
  onMouseMove: (delta: number) => void
  ref: React.Ref<HTMLButtonElement>
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

function IndentHandle({ ref, className, style, children, onMouseUp, onMouseMove }: Props) {
  const { editor } = useCurrentEditor()
  const { isEditable, isTable } = useEditorState({
    editor,
    selector({ editor }) {
      return {
        isEditable: editor?.isEditable,
        isTable: editor?.isActive("table"),
      }
    },
  }) ?? { isTable: false, isEditable: false }

  return (
    <button
      ref={ref}
      className={cn(className, isTable && "hidden")}
      style={style}
      onPointerDown={function (e) {
        if (!isEditable) {
          return
        }
        e.stopPropagation()
        const startX = toStopPoint(e.clientX)
        let delta = 0
        document.body.style.cursor = "ew-resize"

        const handlePointerMove = (pointerEvent: PointerEvent) => {
          delta = toStopPoint(pointerEvent.clientX) - startX
          onMouseMove(delta)
        }

        const handlePointerUp = () => {
          document.body.style.cursor = ""
          onMouseUp(delta)
          document.removeEventListener("pointermove", handlePointerMove)
        }

        document.addEventListener("pointermove", handlePointerMove)
        document.addEventListener("pointerup", handlePointerUp, { once: true })
      }}>
      {children}
      <Separator
        orientation="vertical"
        className="hidden absolute left-1/2 top-full h-screen bg-primary -translate-x-1/2 z-1 pointer-events-none mt-2 group-focus-within:block"
      />
    </button>
  )
}

export default function Ruler() {
  const { editor } = useCurrentEditor()
  const leftRef = useRef<HTMLButtonElement>(null)
  const rightRef = useRef<HTMLButtonElement>(null)
  const hangingRef = useRef<HTMLButtonElement>(null)

  const { pageWidth, marginLeft, marginRight, firstLineIndent, leftIndent, rightIndent } = useEditorState({
    editor,
    selector({ editor }) {
      if (!editor) {
        return { firstLineIndent: 0, leftIndent: 0, rightIndent: 0, isEditable: false }
      }
      const { $anchor } = editor.state.selection
      const node = $anchor.node($anchor.depth)
      const parentNode = $anchor.node($anchor.depth - 1)

      const { marginLeft, marginRight, pageWidth } = editor.state.doc.firstChild?.attrs ?? {} // in cms
      let firstLineIndent = 0,
        leftIndent = 0,
        rightIndent = 0 // in pts

      if (["paragraph", "heading"].includes(node.type.name)) {
        ;({ firstLineIndent = 0, leftIndent = 0, rightIndent = 0 } = node.attrs)
        // for paragraph and heading firstLineIndent is relative to leftIndent
        firstLineIndent = leftIndent + firstLineIndent
      }

      if (parentNode?.type.name === "listItem") {
        // list items needs special care for first line and left indent
        ;({ firstLineIndent, absoluteLeftIndent: leftIndent } = parentNode.attrs)
        firstLineIndent = leftIndent - (firstLineIndent || cmToPoints(0.5))
      }
      return {
        pageWidth,
        marginLeft,
        marginRight,
        leftIndent,
        firstLineIndent,
        rightIndent,
      }
    },
  }) ?? { firstLineIndent: 0, rightIndent: 0, leftIndent: 0, isEditable: false }

  if (!editor) {
    return null
  }

  const stops = Math.floor(pageWidth / stopWidth) * 1.5

  const leftBoundary = (rulerStart + 1) / stopWidth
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
          <IndentHandle
            ref={hangingRef}
            className="group absolute h-1 bg-blue-500 w-2.5 top-[55%] -translate-x-1/2 rounded-[1px] cursor-ew-resize select-none z-1"
            style={{
              left: cmToPixels(marginLeft) + ptToPixels(firstLineIndent),
            }}
            onMouseMove={(delta) => {
              delta = cmToPixels(delta)
              hangingRef.current!.style.left = cmToPixels(marginLeft) + ptToPixels(firstLineIndent) + delta + "px"
            }}
            onMouseUp={(delta) => {
              let newIndent = firstLineIndent + cmToPoints(delta)

              const { $anchor } = editor.state.selection
              const parentNode = $anchor.node($anchor.depth - 1)

              if (parentNode?.type.name === "listItem") {
                newIndent = leftIndent - newIndent
              } else {
                newIndent -= leftIndent
              }
              editor.chain().focus().setIndent({ firstLineIndent: newIndent }).run()
            }}
          />
          {/* First Line Indent End */}

          {/* Left Indent Start */}
          <IndentHandle
            ref={leftRef}
            className="group absolute -translate-x-1/2 cursor-ew-resize select-none z-1 -mt-2"
            style={{
              left: cmToPixels(marginLeft) + ptToPixels(leftIndent),
            }}
            onMouseMove={(delta) => {
              delta = cmToPixels(delta)
              hangingRef.current!.style.left = cmToPixels(marginLeft) + ptToPixels(firstLineIndent) + delta + "px"
              leftRef.current!.style.left = cmToPixels(marginLeft) + ptToPixels(leftIndent) + delta + "px"
            }}
            onMouseUp={(delta) => {
              const newIndent = leftIndent + cmToPoints(delta)
              editor.chain().focus().setIndent({ leftIndent: newIndent }).run()
            }}>
            <IconCaretUpFilled
              className="rotate-180 text-blue-500 fill-blue-500 pointer-events-none scale-200"
              size={8}
              preserveAspectRatio="none"
            />
          </IndentHandle>
          {/* Left Indent End */}

          {/* Right Indent Start */}
          <IndentHandle
            ref={rightRef}
            className="group absolute -translate-y-3/4 translate-x-1/2 cursor-ew-resize select-none z-50"
            style={{
              right: cmToPixels(marginRight) + ptToPixels(rightIndent),
            }}
            onMouseMove={(delta) => {
              delta = cmToPixels(delta)
              rightRef.current!.style.right = cmToPixels(marginRight) + ptToPixels(rightIndent) - delta + "px"
            }}
            onMouseUp={(delta) => {
              const newIndent = rightIndent - cmToPoints(delta)
              editor.chain().focus().setIndent({ rightIndent: newIndent }).run()
            }}>
            <IconCaretUpFilled className="rotate-180 text-blue-500 fill-blue-500" size={16} />
          </IndentHandle>
          {/* Right Indent End */}
        </div>
      </div>
    </div>
  )
}
