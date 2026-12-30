import type {CanvasRaster, CanvasSize} from '../types.ts'

export type CanvasTextureOptions = {
  anisotropy?: number
  /** false for non-color data such as bump maps. */
  color?: boolean
  /** Preserve mipmaps for artwork and repeating surfaces; opt out explicitly for signage. */
  mipmaps?: boolean
  name?: string
  /** Keep the canvas once it is uploaded, for drawing on it again, reading it or uploading it to another renderer. Opt out to free its pixels right then, which a browser painting canvases on the GPU keeps there beside the texture made from them: from then on, the texture’s image only tells its size. */
  retain?: boolean
}
export type CanvasTextureRaster = CanvasRaster & CanvasTextureOptions
export type CanvasTextureRecipe<T> = CanvasSize & CanvasTextureOptions & Pick<CanvasRaster, 'resolution'> & {
  /** Release decoded images or other preparation resources after drawing or cancellation. */
  disposeInputs?: (inputs: T) => void
  draw: (context: CanvasRenderingContext2D, inputs: T) => void
  /** Resolve inputs before allocating or drawing a canvas. Honor the signal for cancellable work. */
  prepare: (signal: AbortSignal) => Promise<T>
}
