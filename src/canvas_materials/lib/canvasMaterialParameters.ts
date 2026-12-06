import type {CanvasMaterialId} from './canvasMaterialIds.ts'
import type {CanvasParameters} from './shaderParameters.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {isCanvasMaterialId} from './canvasMaterialIds.ts'

/** the surface a work’s image is on: its canvas material, if any, with the values it sets for that material’s shader parameters */
export type Canvas = {
  canvasMaterial?: CanvasMaterialId
  canvasParameters?: CanvasParameters
}

const materialId = (value: unknown) => (isCanvasMaterialId(value) ? value : undefined)
const schema = optis({normalizations: {
  canvas_material: materialId,
  new_canvas_material: materialId,
}})

/** Read the independent canvas material overrides for native portraits and for imports and fusion results. */
export default function readCanvasMaterialParameters(input: URL | string = typeof location === 'undefined' ? '' : location.href) {
  return readPermalink(input, {schema})
}

/** The canvas of a work whose own is `canvas`, unless `forced`, like `?canvas_material` for a native work, puts it on another canvas material, which leaves its values for the shader parameters of its own behind. Holds only what it has, to spread into the work. */
export function forceCanvas({canvasMaterial, canvasParameters}: Canvas, forced: CanvasMaterialId | undefined): Canvas {
  const material = forced ?? canvasMaterial
  return {
    ...material ? {canvasMaterial: material} : {},
    ...canvasParameters && material === canvasMaterial ? {canvasParameters} : {},
  }
}
