import { CheckCircle2Icon, XCircleIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const radius = 175
const diameter = Math.round(Math.PI * radius * 2)
const getOffset = (val = 0) => Math.round(((100 - Math.min(val, 100)) / 100) * diameter)

export default function CircleProgress(props) {
  const {
    progress,
    showPercentage,
    textColor,
    textStyle,
    percentSpacing,
    showPercentageSymbol,
    size,
    bgColor,
    progressColor,
    strokeWidth,
  } = props

  const text = showPercentage ? (
    <text style={textStyle} fill={textColor} x={radius} y={radius} textAnchor="middle" dominantBaseline="central">
      {progress}
      {showPercentageSymbol && <tspan dx={percentSpacing}>%</tspan>}
    </text>
  ) : undefined

  console.log({ progress })

  return (
    <span className={cn("group", props.className)} data-progress={progress}>
      <CheckCircle2Icon size={size} className="hidden group-data-[progress=100]:block" color="green" />
      <XCircleIcon color="crimson" className="hidden group-hover:block group-data-[progress=100]:hidden" size={size} />
      <svg
        className="group-hover:hidden group-data-[progress=100]:hidden"
        width={size}
        height={size}
        viewBox="-25 -25 400 400">
        <circle stroke={bgColor} cx="175" cy="175" r="175" strokeWidth={strokeWidth} fill="none" />
        <circle
          stroke={progressColor}
          transform="rotate(-90 175 175)"
          cx="175"
          cy="175"
          r="175"
          strokeDasharray="1100"
          strokeWidth={strokeWidth}
          strokeDashoffset="1100"
          strokeLinecap="round"
          fill="none"
          style={{ strokeDashoffset: getOffset(progress), transition: `stroke-dashoffset 1s ease-out` }}
        />
        {text}
      </svg>
    </span>
  )
}
