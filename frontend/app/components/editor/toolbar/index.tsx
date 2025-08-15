import { useLayoutEffect, useRef, useState } from "react"
import { useCurrentEditor } from "@tiptap/react"

import { Separator } from "@/components/ui/separator"
import { ToggleGroup } from "@/components/ui/toggle-group"
import Alignment from "./alignment"
import Bold from "./bold"
import BulletList from "./bullet-list"
import ClearFormatting from "./clear-formatting"
import ColorPicker from "./color-picker"
import FontFamily from "./font-family"
import FontSize from "./font-size"
import Image from "./image"
import Italic from "./italic"
import Link from "./link"
import More from "./more"
import OrderedList from "./ordered-list"
import PredefinedStyle from "./predefined-style"
import Redo from "./redo"
import Spacing from "./spacing"
import Strike from "./strike"
import Table from "./table"
import Underline from "./underline"
import Undo from "./undo"

export default function Toolbar() {
  const { editor } = useCurrentEditor()
  const toolbarRef = useRef<HTMLDivElement>(null)

  if (!editor) {
    return null
  }

  const controlGroups = [
    [<Undo key="undo" />, <Redo key="redo" />],
    [<FontFamily key="fontFamily" />, <PredefinedStyle key="styles" />, <FontSize key="fontSize" />],
    [
      <Bold key="bold" />,
      <Italic key="italic" />,
      <Underline key="underline" />,
      <Strike key="strike" />,
      <ColorPicker key="fontColor" />,
    ],
    [<Link key="link" />, <Image key="image" />, <Table key="table" />],
    [
      <Alignment key="alignment" />,
      <Spacing key="spacing" />,
      <BulletList key="bullet-list" />,
      <OrderedList key="ordered-list" />,
      <ClearFormatting key="clear-formatting" />,
    ],
  ]
  const [difference, setDifference] = useState(controlGroups.length)

  useLayoutEffect(() => {
    const toolbar = toolbarRef.current
    // IntersectionObserver to know when a toolbar button is no longer visible on screen
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          let idx = Array.prototype.indexOf.call(toolbar?.children, entry.target)
          if (idx === -1) {
            continue
          }
          if (!(entry.target instanceof HTMLElement)) {
            continue
          }

          if (entry.intersectionRatio <= 0.9) {
            setDifference((diff) => Math.min(diff, idx))
            entry.target.style.opacity = "0"
            entry.target.style.pointerEvents = "none"
          } else {
            setDifference((diff) => Math.max(diff, idx))
            entry.target.style = ""
          }
        }
      },
      {
        root: toolbar,
        threshold: Array.from({ length: 10 })
          .fill(null)
          .map((_, idx) => idx / 10),
      },
    )

    for (let idx = 0; idx < (toolbar?.children.length ?? 0); idx++) {
      const element = toolbarRef.current!.children[idx]
      observer.observe(element)
    }
    return () => {
      for (let idx = 0; idx < (toolbar?.children.length ?? 0); idx++) {
        const element = toolbar!.children[idx]
        observer.unobserve(element)
      }
      observer.disconnect()
    }
  }, [])

  if (!editor) {
    return null // Or a loading state
  }

  return (
    <ToggleGroup
      size="sm"
      type="single"
      className="flex !justify-start px-2 bg-white h-auto min-h-10 w-full items-center gap-x-1 border-b">
      <div className="flex flex-nowrap gap-x-1 overflow-hidden items-center shrink" ref={toolbarRef}>
        {controlGroups.map((group, idx) => (
          <div className="flex gap-x-1 items-center" key={idx}>
            {group}
            {idx !== controlGroups.length - 1 && <Separator className="bg-neutral-300 h-6" orientation="vertical" />}
          </div>
        ))}
      </div>
      {difference < controlGroups.length && (
        <More>
          <div className="flex flex-wrap gap-2">
            {controlGroups.slice(difference).map((group, idx) => (
              <div className="flex gap-1 items-center" key={`more-${idx}`}>
                {group}
              </div>
            ))}
          </div>
        </More>
      )}
    </ToggleGroup>
  )
}
