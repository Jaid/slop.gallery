import type {Pixels} from './imageMaps.ts'

import hsl from 'okhsl'

/**
 * A ghost map is the image an image model draws along with a work’s image, like Nano Banana 3 for a Spook Orb’s result: every ghost haunting the picture, which shows it without them, in grays on black, pixel for pixel, white where a ghost shows the most and black where there is none, the things standing in front of a ghost cut out of it in black.
 * Its levels are a single channel of 8 bits, which the `haunted` canvas material reveals seen at a slant (`paintApparitions.ts`).
 */

/** the level of a ghost map under which it shows nothing, 0–1: JPEG’s noise and the faintest mist round its ghosts */
export const ghostFloor = 0.05
/** the least share of a ghost map over its {@link ghostFloor} for it to show any ghost at all: Nano Banana 3’s ghost maps were at most 96% nearly black (13.12.2026), the sparsest of 7 it drew for pictures painted by another model over its floor on 12% (15.12.2026), and an empty black canvas shows none */
export const minimumGhostCoverage = 0.002
/** how the ghosts of a picture show where it shows them all at once: tinting what lies behind them toward a mint and glowing in a paler one, each as far as its share where the ghost map is white, the colors as sRGB bytes */
export const revealedGhosts = {
  glow: hsl.bytes(156, 70, 94),
  glowShare: 0.5,
  tint: hsl.bytes(158, 95, 88),
  tintShare: 0.6,
}

/**
 * The level of every pixel of a ghost map, one byte each in the same order: its luminance laid over black, as transparency means no ghost.
 * Nano Banana 3 draws a ghost map in grays, so its luminance is all there is to it; a colored one counts by how bright it looks.
 */
export function ghostLevels({data, height, width}: Pixels) {
  const levels = new Uint8Array(width * height)
  for (let pixel = 0; pixel < levels.length; pixel++) {
    const index = pixel * 4
    const luminance = 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]
    levels[pixel] = Math.round(luminance * data[index + 3] / 255)
  }
  return levels
}

/** The share of a ghost map’s `levels` over its {@link ghostFloor}, which shows ghosts. */
export function ghostCoverage(levels: Uint8Array) {
  const floor = ghostFloor * 255
  let shown = 0
  for (const level of levels) {
    if (level > floor) {
      shown++
    }
  }
  return shown / Math.max(1, levels.length)
}

/** The pixels of a picture with the ghosts of the levels of its ghost map, of the same size, revealed over it in place, see {@link revealedGhosts}: tinted toward a mint and screened with a paler glow, as strongly as the map draws them over its {@link ghostFloor}, so they show over a bright picture as over a dark one. */
export function revealGhostPixels({data, height, width}: Pixels, levels: Uint8Array) {
  if (levels.length !== width * height) {
    throw new RangeError(`A ${width} × ${height} picture has ${width * height} pixels, not ${levels.length} levels.`)
  }
  const {glow, glowShare, tint, tintShare} = revealedGhosts
  for (const [pixel, level] of levels.entries()) {
    const ghost = Math.min(1, Math.max(0, (level / 255 - ghostFloor) / (1 - ghostFloor)))
    if (!ghost) {
      continue
    }
    for (let channel = 0; channel < 3; channel++) {
      const index = pixel * 4 + channel
      const tinted = data[index] + (tint[channel] - data[index]) * ghost * tintShare
      const light = glow[channel] * ghost * glowShare
      data[index] = Math.round(255 - (255 - tinted) * (255 - light) / 255)
    }
  }
}

/**
 * The picture with the ghosts of its ghost map revealed over it (see {@link revealGhostPixels}), as a WebP: the work as it shows them seen at a slant, all at once, for whoever has to see its ghosts without walking past it, like the model writing its caption, whose narration tells of them. The worker of `ghostMapWorker.ts` draws it off the main thread.
 * The ghost map is stretched over the picture, as it is drawn pixel for pixel in the picture’s shape.
 */
export async function revealedPicture(picture: Blob, ghostMap: Blob) {
  const image = await createImageBitmap(picture)
  const canvas = new OffscreenCanvas(image.width, image.height)
  try {
    const {width, height} = canvas
    const ghosts = await createImageBitmap(ghostMap, {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: 'high',
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    })
    const context = canvas.getContext('2d', {willReadFrequently: true})!
    context.drawImage(ghosts, 0, 0)
    ghosts.close()
    const levels = ghostLevels({
      data: context.getImageData(0, 0, width, height).data,
      width,
      height,
    })
    context.clearRect(0, 0, width, height)
    context.drawImage(image, 0, 0)
    const shown = context.getImageData(0, 0, width, height)
    revealGhostPixels(shown, levels)
    context.putImageData(shown, 0, 0)
    return await canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.92,
    })
  } finally {
    image.close()
  }
}
