import {afterEach, beforeEach, spyOn} from 'bun:test'

import draw from '../../../src/lib/imageEncoding/draw.ts'
import * as encoder from '../../../src/lib/imageEncoding/offload.ts'

/** Use the test’s canvas and bitmap doubles, which live on this thread and aren’t transferable. */
export default function inlineEncoder() {
  let restore: () => void
  beforeEach(() => {
    const stub = spyOn(encoder, 'default').mockImplementation(draw)
    restore = () => stub.mockRestore()
  })
  afterEach(() => restore())
}
