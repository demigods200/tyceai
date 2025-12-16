import toHex from "colornames"

export function ptToTwips(pt: number) {
  return Math.round(pt * 20)
}

export function pxToTwips(px: number) {
  if (!px) {
    return 0
  }
  return Math.round(px * 15)
}

export function pxToCentimeters(cm: number) {
  return cm / 37.7952755906
}

export function pxToPoints(px: number) {
  return px * 0.75
}

export function cmToPixels(cm: number) {
  return cm * 37.7952755906
}

export function cmToTwips(cm: number) {
  return cm * 566.9291338583
}

export function cmToPoints(cm: number) {
  return cm * 28.3464566929
}

export function ptToPixels(pt: number) {
  return (pt * 4) / 3
}

export function ptToCentimeters(pt: number) {
  return pt * 0.0352777778
}

export function emToPoints(em: number, emSize: number = 16) {
  return Math.round(em * emSize * 0.74999943307122)
}

export function twipToPoints(twip: number) {
  return twip * 0.050000283464388
}

/*
 * @param from css string containing unit
 * @param to unit to convert to
 * @param [emSize=16] font size in points (used for calculating line heights)
 * @example
 * const fontSize = convertCSSUnits("16px", "pt")
 *
 * // for line heights
 * const lineHeight = convertCSSUnits("16px", "pt", fontSize)
 */
export function convertCSSUnits(from: string, to: "px" | "cm" | "pt", emSize: number = 16) {
  if (!from) {
    return parseFloat(from)
  }
  const size = parseFloat(from)
  if (from.endsWith(to)) {
    return size
  }

  if (from.endsWith("pt")) {
    if (to === "cm") {
      return ptToCentimeters(size)
    }
    if (to === "px") {
      return ptToPixels(size)
    }
  }

  if (from.endsWith("px")) {
    if (to === "cm") {
      return pxToCentimeters(size)
    }
    if (to === "pt") {
      return pxToPoints(size)
    }
  }

  if (from.endsWith("cm")) {
    if (to === "pt") {
      return cmToPoints(size)
    }
    if (to === "px") {
      return cmToPixels(size)
    }
  }

  if (from.endsWith("em")) {
    if (to === "pt") {
      return emToPoints(size, emSize)
    }
  }

  if (from) {
    console.error(`'${from}' to ${to} conversion is not supported.`)
  }
  return size
}

export function parseColor(color: string) {
  if (!color) {
    return null
  }
  // When you copy content from google docs it has color in rgb(x, x, x) format, convert it to hex code
  const match = color.match(/\brgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i)
  if (match) {
    const hex = match.slice(1).map((color) => {
      const hexValue = parseInt(color, 10).toString(16)
      return hexValue.length === 1 ? "0" + hexValue : hexValue
    })

    return color.replace(match[0], "#" + hex.join(""))
  }
  if (color === "transparent") {
    return ""
  }
  const colorHex = toHex(color)
  if (colorHex) {
    return colorHex
  }
  if (color.startsWith("#")) {
    return color
  }
  return null
}
