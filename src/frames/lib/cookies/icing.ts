import type {BakingSheet} from './bakingSheet.ts'
import type {CookieId} from './designs.ts'

import {texture} from 'three/tsl'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace} from 'three/webgpu'

import {trackLoadingPromise} from '#src/lib/loadingItems.ts'

/** a sheet without a crumb of icing on it */
const bare: BakingSheet = {
  height: 1,
  reliefs: Uint8Array.of(128, 128, 0, 0),
  tones: new Uint8Array(4),
  width: 1,
}
const finish = (pixels: Uint8Array<ArrayBuffer>, {width, height}: BakingSheet, name: string) => {
  const finished = new DataTexture(pixels, width, height)
  finished.name = name
  finished.magFilter = LinearFilter
  finished.minFilter = LinearMipmapLinearFilter
  finished.generateMipmaps = true
  finished.anisotropy = 8
  finished.needsUpdate = true
  return finished
}
const toneOf = (sheet: BakingSheet) => {
  const tone = finish(sheet.tones, sheet, 'Icing')
  tone.colorSpace = SRGBColorSpace
  return tone
}
const reliefOf = (sheet: BakingSheet) => finish(sheet.reliefs, sheet, 'Icing relief')
/**
 * The icing of a frame’s cookies, by their places in `cookies`, for their material to look up, its `tone` and its `relief`, see {@link BakingSheet}.
 *
 * Icing them takes about 20 ms of work each, so a worker does it: the cookies are bare dough at first, a loading item meanwhile, and take their icing once `ready` resolves, swapped in, so the material keeps the pipeline it compiled. Where that fails, they stay bare.
 */
export default function icing(cookies: ReadonlyArray<CookieId>) {
  const [bareTone, bareRelief] = [toneOf(bare), reliefOf(bare)]
  const [tone, relief] = [texture(bareTone), texture(bareRelief)]
  const ready = trackLoadingPromise('cookie-icing', iced(cookies).then(sheet => {
    tone.value = toneOf(sheet)
    relief.value = reliefOf(sheet)
    bareTone.dispose()
    bareRelief.dispose()
  }).catch((error: unknown) => {
    console.warn('The cookies could not be iced and stay bare.', error)
  }))
  return {
    ready,
    relief,
    tone,
  }
}

/** Has a worker of its own ice the sheet, which is gone once that is done: a frame’s materials are made once for the page. */
async function iced(cookies: ReadonlyArray<CookieId>) {
  const worker = new Worker(new URL('bakingSheet.worker.ts', import.meta.url), {
    type: 'module',
    name: 'baking-sheet',
  })
  try {
    return await new Promise<BakingSheet>((resolve, reject) => {
      worker.addEventListener('message', ({data}: MessageEvent<BakingSheet>) => resolve(data))
      worker.addEventListener('error', event => reject(new Error(event.message)))
      worker.postMessage(cookies)
    })
  } finally {
    worker.terminate()
  }
}
