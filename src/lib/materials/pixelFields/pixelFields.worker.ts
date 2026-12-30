import type {PixelFieldName} from './makers.ts'

import makers from './makers.ts'

// Makes one field after another off the page’s main thread and hands each over without copying it.
globalThis.addEventListener('message', ({data: name}: MessageEvent<PixelFieldName>) => {
  const pixels = makers[name]()
  globalThis.postMessage({
    name,
    pixels,
  }, {transfer: [pixels.buffer]})
})
