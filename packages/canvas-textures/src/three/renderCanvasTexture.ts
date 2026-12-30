import type {CanvasTextureRaster} from './types.ts'

import drawCanvas from './drawCanvas.ts'
import textureFromImage from './textureFromImage.ts'

/** Synchronous external-image texture. Its canvas is retained until texture disposal, or without `retain` only until its first upload. */
export default function renderCanvasTexture(options: CanvasTextureRaster) {
  const surface = drawCanvas(options)
  return textureFromImage(surface.canvas, () => surface.dispose(), options)
}
