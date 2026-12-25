import type {SeedInput} from './main.ts'

import makeSeed from './main.ts'

/** The lower half of the seed `make-seed` makes of the same input, an unsigned 16-bit integer, or a rolled one without an input. */
export default function makeUint16Seed(input?: SeedInput) {
  return makeSeed(input) & 0xFF_FF
}
