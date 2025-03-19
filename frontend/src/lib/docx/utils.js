/**
 * Convert points to twips
 * @param {number} pt
 */
export function ptToTwips(pt) {
  return pt * 20
}

/**
 * Convert pixels to twips
 * @param {number} px
 */
export function pxToTwips(px) {
  if (!px) {
    return 0
  }
  return Math.round(px * 15)
}
