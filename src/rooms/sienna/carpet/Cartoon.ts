import type Cartoon from '#src/lib/materials/Cartoon.ts'

export {default} from '#src/lib/materials/Cartoon.ts'

/** A weaver’s cartoon. Coordinates in millimeters from the chandelier, +y toward the vestibule. */
export type Design = {
  draw: (art: Cartoon) => void
  /** A ribbed flatweave instead of clipped pile. */
  flat?: boolean
  fringe: {
    color: number
    length: number
    spacing: number
  }
  /** Face height in meters, including the backing. */
  height: number
  name: string
  /** A quarter cartoon continues across both axes. The weaving, dye changes and wear never mirror. */
  quarter: boolean
}
