import type {CanvasMaterialId} from './canvasMaterialIds.ts'

/**
 * The maps an image model draws along with a work’s image, as further images of the same answer, each telling a canvas material where something in the picture is, pixel for pixel:
 * - `light`: every bulb of the picture, which shows them switched off, in the color and brightness of its light on transparency or black, like Nano Banana 3 draws it for a Christmas Orb’s result; the `blinking` canvas material switches them on (see `blinking/lightMap.ts`)
 * - `ghost`: every ghost of the picture, which shows it without them, in grays on black, white where a ghost shows the most, like Nano Banana 3 draws it for a Spook Orb’s result; the `haunted` canvas material reveals them seen at a slant (see `ghostMap.ts`)
 */
export const imageMapKinds = ['light', 'ghost'] as const
export type ImageMapKind = typeof imageMapKinds[number]
/** the maps a work’s image came with, by their kind, each as the image model answered it */
export type ImageMaps = Partial<Record<ImageMapKind, Blob>>
/** the canvas material that reads each kind of map, so a fusion only asks the image model for a map where its result is on that material (`requestedMap` of `FusionRecipe`) */
export const imageMapReaders = {
  light: 'blinking',
  ghost: 'haunted',
} as const satisfies Record<ImageMapKind, CanvasMaterialId>

/** 8-bit RGBA pixels, row by row from the top, like `ImageData` */
export type Pixels = {
  data: Uint8Array | Uint8ClampedArray
  height: number
  width: number
}

/** what a glance at one of an answer’s images tells, laid over black, as transparency means nothing drawn there */
export type Glance = {
  /** the share of its pixels whose brightest channel stays under 40 */
  black: number
  /** the share of the other pixels whose channels lie more than 24 apart, so far from gray */
  colored: number
}

/** how many pixels wide an answer’s image is glanced at to tell a map from a picture */
const glanceWidth = 256
/** how bright a pixel’s brightest channel may be to count as nearly black, 0–255 */
const blackLevel = 40
/** how far apart a pixel’s channels have to lie for it to count as colored, 0–255; JPEG’s noise on a gray map stays well under it */
const colorSpread = 24

/**
 * How each kind of map is told from a picture at a glance: by a score where it may be one, higher the likelier, or by nothing where it is none; of several scoring alike, the last is likelier, as the model draws its maps after the picture.
 * - A light map is almost all black, 97–99.6% in the blink-masks runs of 09.12.2026, a picture at most 29%, so the blackest is likeliest.
 * - A ghost map is gray, colored nowhere, and largely black: 34–96% in 414 Nano Banana 3 answers to the wordings of the Spook Orb’s prompt tried on 13.12.2026, the less the more its ghosts crowd the scene, and colored in at most 0.2% of the rest, while their pictures were colored in 20–99% of the rest. A dark black and white picture may pass for one too and be blacker still, so all score alike.
 */
export const mapRecognizers: Record<ImageMapKind, (glance: Glance) => number | undefined> = {
  light: ({black}) => (black >= 0.75 ? black : undefined),
  ghost: ({black, colored}) => (black >= 0.25 && colored <= 0.05 ? 1 : undefined),
}

/** What a glance at `pixels` tells, see {@link Glance}. */
export function glance({data, height, width}: Pixels): Glance {
  let black = 0
  let colored = 0
  for (let index = 0; index < width * height * 4; index += 4) {
    const alpha = data[index + 3] / 255
    const red = data[index] * alpha
    const green = data[index + 1] * alpha
    const blue = data[index + 2] * alpha
    const brightest = Math.max(red, green, blue)
    if (brightest < blackLevel) {
      black++
      continue
    }
    if (brightest - Math.min(red, green, blue) > colorSpread) {
      colored++
    }
  }
  const pixels = Math.max(1, width * height)
  return {
    black: black / pixels,
    colored: colored / Math.max(1, width * height - black),
  }
}

/**
 * Which of an answer’s images, by a glance at each (`undefined` for one that can’t be decoded), is the map of each kind of `kinds` and which the picture. Each kind takes the image it scores highest that no kind before it took, the last of several scoring alike, as long as another image is left for the picture; the picture is the last other image before the first map, as the model draws the picture first, else the first other one.
 */
export function rolesOf(glances: ReadonlyArray<Glance | undefined>, kinds: ReadonlyArray<ImageMapKind>) {
  const maps: Partial<Record<ImageMapKind, number>> = {}
  const taken = new Set<number>
  for (const kind of kinds) {
    if (taken.size >= glances.length - 1) {
      break
    }
    let best = -1
    let bestScore = Number.NEGATIVE_INFINITY
    for (const [index, seen] of glances.entries()) {
      const score = seen && !taken.has(index) ? mapRecognizers[kind](seen) : undefined
      if (!(score !== undefined && score >= bestScore)) {
        continue
      }
      best = index
      bestScore = score
    }
    if (!(best !== -1)) {
      continue
    }
    maps[kind] = best
    taken.add(best)
  }
  const others = glances.keys().filter(index => !taken.has(index)).toArray()
  const first = taken.size ? Math.min(...taken) : -1
  return {
    maps,
    picture: others.findLast(index => index < first) ?? others[0],
  }
}

/** What a glance at `image` tells, see {@link Glance}, at {@link glanceWidth} pixels wide. */
export async function glanceAt(image: Blob) {
  const bitmap = await createImageBitmap(image, {
    resizeWidth: glanceWidth,
    resizeQuality: 'medium',
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  try {
    const {width, height} = bitmap
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})!
    context.drawImage(bitmap, 0, 0)
    return glance({
      data: context.getImageData(0, 0, width, height).data,
      width,
      height,
    })
  } finally {
    bitmap.close()
  }
}

/**
 * The images an image model answered a fusion with, sorted into the result’s picture and the maps of `kinds` it was asked to draw along with it, as far as it did, like the light map of a Christmas Orb’s result or the ghost map of a Spook Orb’s (see {@link rolesOf}). A single image is the picture, unlooked at, and so is the first one where no map was asked for.
 * A service that paints the picture first and draws its maps of the finished picture alone answers them in that order (`pictureFirst`), so the first image is the picture, never mistaken for a map, even where it is darker than the map itself, and each one after it is the map of its kind as far as it looks like one.
 * @param options.glanceOf tells what a glance at each image shows
 */
export default async function answerRoles(images: ReadonlyArray<Blob>, kinds: ReadonlyArray<ImageMapKind>, {glanceOf = glanceAt, pictureFirst = false}: {
  glanceOf?: (image: Blob) => Promise<Glance>
  pictureFirst?: boolean
} = {}): Promise<{
  maps: ImageMaps
  picture: Blob
}> {
  if (!images.length) {
    throw new TypeError('The image model answered without an image.')
  }
  if (images.length === 1 || !kinds.length) {
    return {
      maps: {},
      picture: images[0],
    }
  }
  // One that can’t be decoded is no map; should it be the picture, encoding it fails like any undecodable answer.
  const glanceAtImage = async (image: Blob): Promise<Glance | undefined> => {
    try {
      return await glanceOf(image)
    } catch {}
  }
  if (pictureFirst) {
    const [picture, ...drawn] = images
    const glances = await Promise.all(drawn.slice(0, kinds.length).map(glanceAtImage))
    return {
      maps: Object.fromEntries(glances.entries().flatMap(([index, seen]) => (seen && mapRecognizers[kinds[index]](seen) !== undefined ? [[kinds[index], drawn[index]]] : []))),
      picture,
    }
  }
  const glances = await Promise.all(images.map(glanceAtImage))
  const {maps, picture} = rolesOf(glances, kinds)
  return {
    maps: Object.fromEntries(Object.entries(maps).map(([kind, index]) => [kind, images[index]])),
    picture: images[picture],
  }
}
