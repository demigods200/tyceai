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
