import bakingSheet from './bakingSheet.ts'
import {designs} from './designs.ts'

// Ices the one sheet there is off the page’s main thread and hands it over without copying it.
const sheet = bakingSheet(Object.values(designs))
globalThis.postMessage(sheet, {transfer: [sheet.reliefs.buffer, sheet.tones.buffer]})
