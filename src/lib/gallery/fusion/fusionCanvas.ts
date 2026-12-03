import {loadBlob} from '../artworkImage.ts'

/** The base of a local fusion, in the shape of the first image, at most 2048 px on its longest edge. Each further image covers it from a gilded, wavy cut on, each cut further right. */
export default async function fusionCanvas(sources: ReadonlyArray<Blob | string>) {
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
      const fit = Math.max(w / image.width, h / image.height)
      context.drawImage(image, (w - image.width * fit) / 2, (h - image.height * fit) / 2, image.width * fit, image.height * fit)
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
