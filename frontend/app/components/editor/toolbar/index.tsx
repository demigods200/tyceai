import { useState } from "react"
import { useCurrentEditor, useEditorState } from "@tiptap/react"

import { Separator } from "@/components/ui/separator"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import Alignment from "./alignment"
import Bold from "./bold"
import BulletList from "./bullet-list"
import CellBackgroundColor from "./cell-background-color"
import CellBorder from "./cell-border"
import CellBorderColor from "./cell-border-color"
import CellBorderStyle from "./cell-border-style"
import CellBorderWidth from "./cell-border-width"
import ClearFormatting from "./clear-formatting"
import FontColor from "./font-color"
import FontFamily from "./font-family"
import FontSize from "./font-size"
import Highlight from "./highlight"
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
  const { isTable, isReadonly } = useEditorState({
    editor,
    selector({ editor }) {
      return { isTable: editor?.isActive("table"), isReadonly: !editor?.isEditable }
    },
  }) ?? { isTable: false, isReadonly: false }

  const controlGroups = [
    [<Undo key="undo" />, <Redo key="redo" />],
    [<FontFamily key="fontFamily" />, <PredefinedStyle key="styles" />, <FontSize key="fontSize" />],
    [
      <Bold key="bold" />,
      <Italic key="italic" />,
      <Underline key="underline" />,
      <Strike key="strike" />,
      <FontColor key="fontColor" />,
      <Highlight key="highlight" />,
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

  if (isTable) {
    const tableControls = [
      <CellBackgroundColor key="cell-background-color" />,
      <CellBorderColor key="cell-border-color" />,
      <CellBorderWidth key="cell-border-width" />,
      <CellBorderStyle key="cell-border-style" />,
      <CellBorder key="cell-border" />,
    ]
    controlGroups.push(tableControls)
  }

  const [difference, setDifference] = useState(controlGroups.length)

  if (!editor || isReadonly) {
    return null // Or a loading state
  }

  function hideMoreOnResize(element: HTMLDivElement) {
    if (!element) {
      return
    }
    const observer = new ResizeObserver(([entry]) => {
      let width = 0

      for (let idx = 0; idx < entry.target.children.length; idx++) {
        const child = entry.target.children.item(idx)
        if (!child) {
          continue
        }

        width += child.scrollWidth

        if (width > entry.target.clientWidth) {
          setDifference(idx)
          return
        }
      }
      setDifference(controlGroups.length)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }

  return (
    <ToggleGroup
      size="sm"
      type="single"
      className="flex !justify-start px-2 bg-white h-auto min-h-10 w-full items-center gap-x-1 border-b">
      <div className="flex flex-nowrap gap-x-1 overflow-hidden items-center shrink w-[1200px]" ref={hideMoreOnResize}>
        {controlGroups.map((group, idx) => (
          <div
            key={idx}
            className={cn("flex gap-x-1 items-center", difference <= idx && "opacity-0 w-0 pointer-events-none")}>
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
