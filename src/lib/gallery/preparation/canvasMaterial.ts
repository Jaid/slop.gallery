import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {ImageSize} from '#src/canvas_materials/lib/canvasSurface.ts'
import type {ImageMaps} from '#src/canvas_materials/lib/imageMaps.ts'
import type {CanvasParameters} from '#src/canvas_materials/lib/shaderParameters.ts'
import type {NodeMaterial, Texture} from 'three/webgpu'

import {imageMapKinds} from '#src/canvas_materials/lib/imageMaps.ts'

import Spares from './Spares.ts'

/** an image on a canvas material as a work shows it hung: the material, its image’s texture, the size it spans, its values for shader parameters and the maps its image came with */
export type CanvasLook = ImageSize & {
  kind: CanvasMaterialId
  map: Texture
  maps?: ImageMaps
  parameters?: CanvasParameters
}
type Spare = CanvasLook & {material: NodeMaterial}

const spares = new Spares<Spare>
const sameParameters = (a: CanvasParameters = {}, b: CanvasParameters = {}) => {
  const names = Object.keys(a)
  return names.length === Object.keys(b).length && names.every(name => a[name] === b[name])
}
const fits = ({height, kind, map, maps, parameters, width}: CanvasLook) => (spare: Spare) => spare.kind === kind && spare.map === map && spare.width === width && spare.height === height && sameParameters(spare.parameters, parameters) && imageMapKinds.every(mapKind => spare.maps?.[mapKind] === maps?.[mapKind])

/** Keeps a material made and drawn ahead for the work that shows `look` next, like the result of a fusion its portal rehearsed, with everything its canvas material made of the image by now. Returns how to take it back while nobody took it over, which gives it back to the caller, who disposes it then. */
export function spareCanvasMaterial(look: CanvasLook, material: NodeMaterial) {
  const spare = {
    ...look,
    material,
  }
  spares.put(spare)
  return () => spares.take(candidate => candidate === spare)?.material
}

/** The material kept for a work showing `look`, if any, which the work then owns and disposes. */
export function takeCanvasMaterial(look: CanvasLook) {
  return spares.take(fits(look))?.material
}
