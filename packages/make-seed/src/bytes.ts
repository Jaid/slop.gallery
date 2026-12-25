import type {SeedInput} from './main.ts'

import makeSeed from './main.ts'

/** The seed `make-seed` makes of the same input as its 4 bytes, the lowest first on every machine, or rolled ones without an input. */
export default function makeSeedBytes(input?: SeedInput) {
  const bytes = new Uint8Array(4)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, makeSeed(input), true)
  return bytes
}
