import { useState } from "react"

import { cn } from "@/lib/utils"

const MAX_ROWS = 12
const MAX_COLS = 12

type Props = {
  onSelect: (rows: number, cols: number) => void
}

export default function TableGrid({ onSelect }: Props) {
  const [activeCell, setActiveCell] = useState<[number, number]>()

  return (
    <div className="flex flex-col gap-1">
      <div className="grid w-max h-max" style={{ gridTemplateRows: `repeat(${MAX_ROWS}, minmax(0, 1fr))` }}>
        {Array.from({ length: MAX_ROWS })
          .fill(null)
          .map((_, idx) => (
            <div
              key={idx}
              className="grid group"
              style={{ gridTemplateColumns: `repeat(${MAX_COLS}, minmax(0, 1fr))` }}>
              {Array.from({ length: MAX_COLS })
                .fill(null)
                .map((_, jdx) => (
                  <div
                    key={jdx}
                    className={cn(
                      "size-4 border",
                      "group-first:first:rounded-tl-sm group-first:last:rounded-tr-sm",
                      "group-last:first:rounded-bl-sm group-last:last:rounded-br-sm",
                      activeCell && activeCell[0] > idx && activeCell[1] > jdx && "bg-primary/50",
                    )}
                    onMouseOver={() => setActiveCell([idx + 1, jdx + 1])}
                    onClick={() => onSelect(idx + 1, jdx + 1)}
                  />
                ))}
            </div>
          ))}
      </div>
      {activeCell && <p className="text-center text-xs tabular-nums">{activeCell.join(" x ")}</p>}
    </div>
  )
}
