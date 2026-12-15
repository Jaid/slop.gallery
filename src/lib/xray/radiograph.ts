import type {Pixels, WireframeMask} from 'wireframe-mask'

/** the longer side of a work’s radiograph in pixels, as fine as its wireframe */
export const radiographEdge = 1024
/** how much each of a pixel’s red, green and blue adds to its brightness: Rec. 709’s luma of the values as the image model painted them */
const luma = [0.2126, 0.7152, 0.0722] as const

/** The size of the radiograph of a work whose image is `width` × `height` pixels: its shape, `edge` pixels along its longer side. */
export function radiographSize(width: number, height: number, edge = radiographEdge) {
  const scale = edge / Math.max(width, height)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** The mask of a radiograph’s pixels: how bright each of them shows laid over black, from 0 to 255, so whatever is transparent stays dark. */
export function radiographMask({data, height, width}: Pixels): WireframeMask {
  const mask = new Uint8Array(width * height)
  for (let index = 0; index < mask.length; index++) {
    const offset = index * 4
    const brightness = data[offset] * luma[0] + data[offset + 1] * luma[1] + data[offset + 2] * luma[2]
    mask[index] = Math.round(brightness * data[offset + 3] / 255)
  }
  return {
    data: mask,
    width,
    height,
  }
}
