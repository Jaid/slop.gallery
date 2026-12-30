import type {LightReading} from './lightMap.ts'
import type {LightMapAnswer, LightMapJob} from './lightMap.worker.ts'
import type {Texture, TextureNode} from 'three/webgpu'

import {textureFromPixels} from 'canvas-textures/three'
import {texture} from 'three/tsl'

import {readArtwork} from '#src/lib/loadArtworkTexture.ts'
import {trackLoadingPromise} from '#src/lib/loadingItems.ts'

/** what the blinking material lights a work’s bulbs by, see `LightTextures`: textures of nothing to light at first, which take the light map’s bulbs once it is read */
export type BlinkingLights = {
  /** Frees the textures, the material they go with being disposed. */
  dispose: () => void
  /** the light string A casts nearby and how far it is */
  lightsA: TextureNode
  /** the light string B casts nearby and how far it is */
  lightsB: TextureNode
  /** string A’s bulbs in red, string B’s in green and how deep inside its bulb each pixel lies in blue */
  masks: TextureNode
  /** resolves once the light map is read, with whether its bulbs blink: not without a light map, nor where too few of its bulbs agree with the picture or it can’t be read */
  ready: Promise<boolean>
}

/** the readings of the light maps read so far, which every material showing a work shares, by the light map */
const readings = new WeakMap<Blob, Promise<LightReading>>
/** the jobs asked of the worker, by their id */
const jobs = new Map<number, PromiseWithResolvers<LightReading>>
let lastJob = 0
let lastLights = 0
let worker: Worker | undefined
/** The reading of `lightMap`, which came with the image `picture` decodes, read once for every material showing it and whatever else asks what it holds, like the proof editor, which tells its bulbs; only the first to ask has the image decoded. */
export function readingOf(lightMap: Blob, picture: () => Promise<ImageBitmap>) {
  let reading = readings.get(lightMap)
  if (!reading) {
    reading = picture().then(bitmap => {
      const id = ++lastJob
      const job = Promise.withResolvers<LightReading>()
      jobs.set(id, job)
      const message: LightMapJob = {
        id,
        lightMap,
        picture: bitmap,
      }
      lightMapWorker().postMessage(message, [bitmap])
      return job.promise
    })
    readings.set(lightMap, reading)
  }
  return reading
}
/** The worker that reads the light maps, which starts with the first and stays for the page. */
function lightMapWorker() {
  if (worker) {
    return worker
  }
  worker = new Worker(new URL('lightMap.worker.ts', import.meta.url), {
    type: 'module',
    name: 'light-map',
  })
  worker.addEventListener('message', ({data: {error, id, reading}}: MessageEvent<LightMapAnswer>) => {
    const job = jobs.get(id)
    jobs.delete(id)
    if (reading) {
      job?.resolve(reading)
    } else {
      job?.reject(new Error(error ?? 'The light map worker answered nothing.'))
    }
  })
  // The light maps asked for so far stay unlit.
  worker.addEventListener('error', event => {
    for (const job of jobs.values()) {
      job.reject(new Error(`The light map worker failed: ${event.message}`))
    }
    jobs.clear()
  })
  return worker
}
/** A texture of a single texel, which lights nothing: no bulb in `masks`, and the light of either string out of reach. As sharp and as colored as the texture it stands in for, so its material compiles to the same pipeline. */
const unlit = (color: boolean) => textureFromPixels({
  data: Uint8Array.of(0, 0, 0, 255),
  width: 1,
  height: 1,
}, {
  color,
  name: 'blinking-unlit',
})

/**
 * The lights of the work whose image `map` holds, from the light map its image came with, if any, for the blinking material to switch on.
 * Reading a light map takes about half a second of work, so a worker does it: the textures light nothing at first, a loading item meanwhile, and take the bulbs once `ready` resolves, swapped for others, so the material’s pipeline stays the one it compiled. Every material showing the work shares the reading, each with textures of its own.
 */
export default function blinkingLights(map: Texture, lightMap?: Blob): BlinkingLights {
  const owned = [unlit(false), unlit(true), unlit(true)]
  const [masks, lightsA, lightsB] = owned.map(stand => texture(stand))
  let disposed = false
  const light = async (drawn: Blob) => {
    const {fieldScale, height, textures, width} = await readingOf(drawn, () => readArtwork(map, image => createImageBitmap(image)))
    if (disposed || !textures) {
      return false
    }
    const field = {
      width: Math.ceil(width / fieldScale),
      height: Math.ceil(height / fieldScale),
    }
    const read = [
      textureFromPixels({
        data: textures.masks,
        width,
        height,
      }, {
        color: false,
        name: 'blinking-masks',
      }),
      textureFromPixels({
        data: textures.lightsA,
        ...field,
      }, {name: 'blinking-lights-a'}),
      textureFromPixels({
        data: textures.lightsB,
        ...field,
      }, {name: 'blinking-lights-b'}),
    ]
    owned.push(...read)
    ;[masks.value, lightsA.value, lightsB.value] = read
    return true
  }
  // A loading item until then, which captures and the frozen world’s frames wait for.
  const ready = lightMap ? trackLoadingPromise(`blinking-lights:${++lastLights}`, light(lightMap).catch((error: unknown) => {
    console.warn('The light map could not be read; the work’s lights stay off.', error)
    return false
  })) : Promise.resolve(false)
  return {
    masks,
    lightsA,
    lightsB,
    ready,
    dispose() {
      disposed = true
      for (const uploaded of owned) {
        uploaded.dispose()
      }
    },
  }
}
