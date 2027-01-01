import Cartoon from '#src/rooms/sienna/carpet/Cartoon.ts'

/** Rasterize one drawing in the pixel worker, top of the drawing at v = 1. */
export default function sheet({width, height}: {
  height: number
  width: number
}, draw: (a: Cartoon) => void) {
  const context = new OffscreenCanvas(width, height).getContext('2d', {
    willReadFrequently: true,
    alpha: false,
  })!
  context.translate(0, height)
  context.scale(1, -1)
  draw(new Cartoon(context))
  const {data} = context.getImageData(0, 0, width, height)
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}
