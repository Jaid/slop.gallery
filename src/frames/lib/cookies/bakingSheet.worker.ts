import type {CookieId} from './designs.ts'

import bakingSheet from './bakingSheet.ts'
import {designs} from './designs.ts'

// Ices the one sheet it is asked for off the page’s main thread and hands it over without copying it.
globalThis.addEventListener('message', ({data}: MessageEvent<ReadonlyArray<CookieId>>) => {
  const sheet = bakingSheet(data.map(id => designs[id]))
  globalThis.postMessage(sheet, {transfer: [sheet.reliefs.buffer, sheet.tones.buffer]})
})
