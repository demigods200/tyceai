import { cmToPoints, ptToCentimeters, ptToPixels, ptToTwips, pxToPoints, twipToPoints } from "./utils"

export default class Unit {
  // base value stored as points
  #val: number

  constructor(value: number | undefined) {
    this.#val = value ?? NaN
  }

  get isValid() {
    return !Number.isNaN(this.#val)
  }

  get points() {
    return this.#val
  }

  get twips() {
    return ptToTwips(this.#val)
  }

  get pixels() {
    return ptToPixels(this.#val)
  }

  get cms() {
    return ptToCentimeters(this.#val)
  }

  static fromTwips(value: number | undefined) {
    return new this(value && twipToPoints(value))
  }

  static fromPixels(value: number | undefined) {
    return new this(value && pxToPoints(value))
  }

  static fromCms(value: number | undefined) {
    return new this(value && cmToPoints(value))
  }
}
