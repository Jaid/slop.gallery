import type {Portrait, PortraitRatio, Vec3} from './types.ts'

import {shiftVoices} from 'procedural-audio'

import world from '#src/worlds/current.ts'

import {modelImageType} from '../ai/modelImage.ts'
import arrivalVoices, {arrivalGap} from '../audio/arrivalVoices.ts'
import {defaultPortraitArea} from '../placement/portraitSlots.ts'
import worldClock from '../worldClock.ts'
import {arrivalFrame, bodyPose, cameraPose, loadBlob, newPortrait, notify, playSound} from './actions.ts'
import {expectArrivals} from './collectionArrivals.ts'
import decodeImport from './decodeImport.ts'
import {maximumArtworkEdge, maximumImportFiles, maximumPortraits} from './imagePolicy.ts'
import {useGallery} from './store.ts'

/** how much further out each further work of the same import lands in front of the player, a little more than the deepest frame, so none starts inside another */
const arrivalSpacing = 0.12
/** how far in front of the player’s body a work dropped at their feet stands up, in meters past their capsule */
const feetClearance = 0.3
/** the fewest pixels a blank work’s image spans on either edge */
const blankMinimumEdge = 32
/** what both edges of a blank work’s image are a multiple of, in pixels */
const blankEdgeStep = 4

/** an image with its size in pixels */
export type SizedImage = {
  height: number
  image: Blob
  width: number
}

/** The frame of an image in meters: its own aspect at an area of `area` cm². */
export function imageSize(width: number, height: number, area = defaultPortraitArea) {
  if (!(width > 0 && height > 0) || !Number.isFinite(width + height)) {
    throw new Error('Choose an image with valid dimensions.')
  }
  const ratio = width / height
  if (ratio < 1 / 12 || ratio > 12) {
    throw new Error('This image is too panoramic for a frame. Try a crop between 1:12 and 12:1.')
  }
  const squareMeters = area / 10_000
  return {
    width: Math.sqrt(squareMeters * ratio),
    height: Math.sqrt(squareMeters / ratio),
  }
}

/** The centered part of an image, as x, y, width and height, that is at most `limit` times as wide as tall or as tall as wide. */
export function centeredCrop(width: number, height: number, limit = 2) {
  const cropWidth = Math.min(width, height * limit)
  const cropHeight = Math.min(height, width * limit)
  return [(width - cropWidth) / 2, (height - cropHeight) / 2, cropWidth, cropHeight] as const
}

/** An image or a video’s first frame as an imported work keeps it: works wider than 2:1 or taller than 1:2 only their middle, at most 4096 px on its longer edge, on an opaque ground, with the size in pixels of the part it keeps. An SVG is drawn at exactly 4096 px on its longer edge, whatever its own size. */
export async function importedImage(source: Blob | string): Promise<SizedImage> {
  const decoded = await decodeImport(source)
  try {
    const crop = centeredCrop(decoded.width, decoded.height)
    const [, , width, height] = crop
    // Validate cropped dimensions before encoding.
    imageSize(width, height)
    const fit = maximumArtworkEdge / Math.max(width, height)
    const scale = decoded.vector ? fit : Math.min(1, fit)
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('The image could not be decoded.')
    }
    context.fillStyle = '#f2eee3'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(decoded.source, ...crop, 0, 0, canvas.width, canvas.height)
    return {
      image: await canvas.convertToBlob({
        type: 'image/webp',
        quality: 0.94,
      }),
      width,
      height,
    }
  } finally {
    decoded.close()
  }
}

/** A blank work’s image: plain white, exactly in `ratio`, at the smallest size whose edges are both multiples of {@link blankEdgeStep} and at least {@link blankMinimumEdge} px. */
export async function blankImage(ratio: PortraitRatio) {
  // A ratio’s id is in lowest terms, so its multiples are all the sizes exactly in it.
  const [across, down] = ratio.split(':').map(Number)
  let times = 1
  while (across * times % blankEdgeStep || down * times % blankEdgeStep || Math.min(across, down) * times < blankMinimumEdge) {
    times++
  }
  const canvas = new OffscreenCanvas(across * times, down * times)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvasImage(canvas)
}

/**
 * A provider’s output as a work keeps it: in whatever shape it came, at most {@link maximumArtworkEdge} pixels on its longer edge, on an opaque ground.
 * Where it leaves anything transparent, like an image model that cut the subject out of its background, `ground` shows through, the image it was made of, covering it; a plain color only where there is none or it can’t be decoded. A JPEG has no transparency, so its ground isn’t even decoded.
 */
export async function encodeGeneratedImage(source: Blob, ground?: Blob | string) {
  const bitmap = await createImageBitmap(source)
  try {
    imageSize(bitmap.width, bitmap.height)
    const scale = Math.min(1, maximumArtworkEdge / Math.max(bitmap.width, bitmap.height))
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)))
    // The only consumer is the WebP encoder. Keep the pixels on the CPU so convertToBlob doesn’t wait for the portal’s queued GPU frames.
    const context = canvas.getContext('2d', {willReadFrequently: true})!
    context.fillStyle = '#eee8d7'
    context.fillRect(0, 0, canvas.width, canvas.height)
    if (ground !== undefined && modelImageType(await source.slice(0, 12).bytes()) !== 'image/jpeg') {
      const below = await loadBlob(ground).then(blob => createImageBitmap(blob)).catch(() => {})
      if (below) {
        drawCovering(context, below)
        below.close()
      }
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await canvasImage(canvas)
  } finally {
    bitmap.close()
  }
}

/** The local stand-in for a fusion of several images: a cut-paper collage in the shape of the first, which every further one covers from a wavy cut on, each cut further right, the cuts gilded, on a canvas, which is encoded once whatever else goes over it is drawn too, see {@link canvasImage}. */
export async function collageImages(sources: ReadonlyArray<Blob | string>) {
  if (!sources.length) {
    throw new Error('A collage needs at least one image.')
  }
  const bitmaps: Array<ImageBitmap> = []
  try {
    for (const source of sources) {
      bitmaps.push(await createImageBitmap(await loadBlob(source)))
    }
    const [base, ...others] = bitmaps
    const scale = Math.min(1, 2048 / Math.max(base.width, base.height))
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(base.width * scale)), Math.max(1, Math.round(base.height * scale)))
    const context = canvas.getContext('2d')!
    context.drawImage(base, 0, 0, canvas.width, canvas.height)
    const {width: w, height: h} = canvas
    // Cut k of n images runs around k/n of the width, swinging out less the more images share it.
    const cut = (index: number) => {
      const middle = (index + 1) / bitmaps.length
      const swing = 0.9 / bitmaps.length
      const slant = 0.04 / bitmaps.length
      context.moveTo(w * (middle - slant), 0)
      context.bezierCurveTo(w * (middle + swing), h * 0.3, w * (middle - swing), h * 0.7, w * (middle + slant), h)
    }
    for (const [index, image] of others.entries()) {
      context.save()
      context.beginPath()
      cut(index)
      context.lineTo(w, h)
      context.lineTo(w, 0)
      context.closePath()
      context.clip()
      drawCovering(context, image)
      context.restore()
    }
    context.strokeStyle = '#d6b779'
    context.lineWidth = Math.max(2, w * 0.003)
    for (const index of others.keys()) {
      context.beginPath()
      cut(index)
      context.stroke()
    }
    return canvas
  } finally {
    for (const bitmap of bitmaps) {
      bitmap.close()
    }
  }
}

/** Where a work `height` meters tall lands that hangs nowhere: standing on the floor right in front of the feet of the player, whose `body` is a capsule, facing them, the `index`th of the same import further out than those before, but never through the wall they face, from where it topples over. */
export function atFeet(pose: {
  direction: Vec3
  position: Vec3
}, body: {
  center: Vec3
  radius: number
}, height: number, index = 0) {
  const level = Math.hypot(pose.direction[0], pose.direction[2])
  // Looking straight down, the view has no heading, which the work then takes as north.
  const [dx, dz] = level > 1e-6 ? [pose.direction[0] / level, pose.direction[2] / level] : [0, -1]
  const wall = world.wallDistance(pose.position, [dx, 0, dz]) - 0.45
  const distance = Math.max(body.radius + 0.1, Math.min(body.radius + feetClearance + index * arrivalSpacing, wall))
  const x = body.center[0] + dx * distance
  const z = body.center[2] + dz * distance
  return {
    position: [x, world.placement.floorHeight([x, body.center[1], z]) + height / 2 + 0.02, z] as Vec3,
    rotation: Math.atan2(-dx, -dz),
  }
}

/** What is drawn on `canvas` as a work keeps it: a WebP at its size. */
export async function canvasImage(canvas: OffscreenCanvas): Promise<SizedImage> {
  return {
    image: await canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.94,
    }),
    width: canvas.width,
    height: canvas.height,
  }
}

/** Draws `image` over the whole canvas of `context`, scaled to cover it and centered, its overhang cut off. */
function drawCovering(context: OffscreenCanvasRenderingContext2D, image: ImageBitmap) {
  const {width, height} = context.canvas
  const fit = Math.max(width / image.width, height / image.height)
  context.drawImage(image, (width - image.width * fit) / 2, (height - image.height * fit) / 2, image.width * fit, image.height * fit)
}

export default class ImageImporter {
  /** how many works have arrived so far, which tunes each one’s sound */
  private arrivals = 0
  private disposed = false
  /** when the last work’s arrival sounds, in seconds of the world’s clock, which the sound engine’s runs in step with */
  private lastArrival = Number.NEGATIVE_INFINITY
  private queue = Promise.resolve()

  constructor(private readonly onImport: (portrait: Portrait) => void) {}
  dispose() {
    this.disposed = true
  }

  /** Brings in up to 12 works, each standing at the player’s feet (see {@link atFeet}). Under the pause menu, they go straight into the collection, already known to the player, who brought them in, leading it until the menu closes (see `collectionArrivals.ts`), and wait there once the game resumes. */
  import(files: Array<File>) {
    const collecting = worldClock.frozen
    const accepted = files.slice(0, maximumImportFiles)
    const places = collecting ? expectArrivals(accepted.length) : []
    // Capture the drop location before decoding; walking must not move an in-flight import.
    const pose = {
      position: [...cameraPose.position] as Vec3,
      direction: [...cameraPose.direction] as Vec3,
    }
    const body = {
      center: [...bodyPose.center] as Vec3,
      radius: bodyPose.radius,
    }
    // A work takes the portrait area of the room the player is in.
    const area = world.portraitArea(undefined, useGallery.getState().room)
    this.queue = this.queue.catch(() => {}).then(async () => {
      let drops = 0
      for (const [index, file] of accepted.entries()) {
        if (this.disposed) {
          break
        }
        try {
          if (useGallery.getState().portraits.length >= maximumPortraits) {
            throw new Error('The collection is full. Remove a work to make room.')
          }
          const {image: source, width: cropWidth, height: cropHeight} = await importedImage(file)
          // dispose() can run during decoding, which the narrowing from the check above cannot see.
          if (this.disposed as boolean) {
            break
          }
          const size = imageSize(cropWidth, cropHeight, area)
          const p = newPortrait(source, size.width, size.height, pose)
          if (collecting) {
            p.interacted = true
          }
          Object.assign(p, atFeet(pose, body, size.height, drops++))
          // Where it lands decides its frame, which may be another room’s than the player’s, through a doorway.
          p.frame = arrivalFrame(p.position, pose.position, p.id)
          useGallery.getState().add(p)
          places.at(index)?.(p.id)
          this.arrive()
          this.onImport(p)
        } catch (error) {
          notify(Error.isError(error) ? `${file.name}: ${error.message}` : 'That file could not be imported.')
        }
      }
      // Those that never arrived give up their places.
      for (const place of places) {
        place()
      }
    })
    return this.queue
  }

  /** Sounds a work arriving, each tuned a little apart and at least {@link arrivalGap} after the one before. */
  private arrive() {
    const now = worldClock.now() / 1000
    const delay = Math.max(0, this.lastArrival + arrivalGap - now)
    this.lastArrival = now + delay
    const index = this.arrivals++
    playSound(shiftVoices(arrivalVoices(Math.sin(index * 2.39996)), delay), `arrival:${index}`)
  }
}
