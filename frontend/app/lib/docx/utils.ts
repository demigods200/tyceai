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

export function convertUnits(from: string, to: "px" | "cm" | "pt") {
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
      return emToPoints(size)
    }
  }

  console.error(`${from} to ${to} conversion is not supported.`)
  return size
}
