import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, positionLocal, step, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** The rime’s adjustable density and glitter, or the proof editor’s uniforms. */
export type RimeKnobs = {
  /** how densely ice feathers and glassy grains cover the edge frost */
  density: Amount
  /** how much the ice catches narrow flashes like the Frost Orb’s former diamond dust */
  sparkle: Amount
}

type Float = Node<'float'>

/** how far apart the little ice feathers start, in meters */
export const featherPitch = 0.012
/** how far apart the grains of granular ice lie, in meters */
export const grainPitch = 0.0011
/** how far the rime may grow into an ordinary print from its edge, in meters */
export const reach = 0.065

const featherHeight = 0.00009
const featherWidth = 0.00075
const branchPitch = 0.0038
const grainRadius = 0.00032

/**
 * Window rime laid over a print: a milky, glassy edge frost with branching ice feathers and small facets of granular ice. The crystals gather most at the corners and edges, where condensation would freeze, while bright snowy areas receive a little granular glitter of their own. The Frost Orb therefore keeps the former diamond-dust finish’s flashes, but the flashes now share the frost’s branching shapes and cold glaze.
 */
export default function paintRime(material: MeshPhysicalNodeMaterial, {fine, footprint, halfExtent, image, luminance, position}: CanvasSurface, knobs: RimeKnobs) {
  const density = amountNode(knobs.density)
  const sparkle = amountNode(knobs.sparkle)
  const pixel = footprint.toVar('rimePixel')
  const local = positionLocal.xy
  const edgeX = halfExtent.x.sub(local.x.abs())
  const edgeY = halfExtent.y.sub(local.y.abs())
  // Feathers on one edge. They share a cell, but each bends and grows a different length;
  // the barbs repeat along its stem like a fern rather than forming a regular hatch.
  const ferns = (inward: Float, tangent: Float, seed: number) => {
    const cells = tangent.div(featherPitch).floor().toVar(`rimeCell${seed}`)
    const random = mx_cell_noise_vec3(vec3(cells, seed * 17.3, seed * 5.7))
    const root = tangent.sub(cells.mul(featherPitch)).sub(featherPitch * 0.5).sub(random.x.sub(0.5).mul(featherPitch * 0.42))
    const length = random.y.mul(reach * 0.72).add(reach * 0.23)
    const progress = inward.div(length).clamp()
    const centerline = mx_noise_float(vec2(inward.mul(83), cells.mul(0.31).add(seed))).mul(progress).mul(featherPitch * 0.12)
    const stemSide = root.sub(centerline)
    const inside = inward.greaterThanEqual(0).and(inward.lessThanEqual(length)).select(float(1), float(0))
    const stem = insideBy(stemSide.abs().sub(random.z.mul(0.65).add(0.45).mul(featherWidth)), pixel).mul(inside)
    const row = inward.div(branchPitch).floor()
    const localInward = inward.sub(row.mul(branchPitch))
    const branchSide = stemSide.abs().sub(localInward.mul(0.72))
    const branchLength = progress.oneMinus().mul(0.65).add(0.18).mul(branchPitch).mul(row.sin().abs().mul(0.35).add(0.65))
    const branch = insideBy(branchSide.abs().sub(float(featherWidth).mul(0.72)), pixel).mul(inside).mul(localInward.lessThanEqual(branchLength).select(float(1), float(0)))
    const open = random.y.mul(0.5).add(random.x.mul(0.3)).add(0.12).clamp()
    return stem.max(branch.mul(open))
  }
  const horizontal = ferns(edgeY, local.x, 1).mul(edgeY.max(0).lessThanEqual(reach).select(float(1), float(0))).max(ferns(edgeY, local.x, 2).mul(edgeY.max(0).lessThanEqual(reach * 0.72).select(float(1), float(0))))
  const vertical = ferns(edgeX, local.y, 3).mul(edgeX.max(0).lessThanEqual(reach).select(float(1), float(0))).max(ferns(edgeX, local.y, 4).mul(edgeX.max(0).lessThanEqual(reach * 0.72).select(float(1), float(0))))
  const fern = horizontal.max(vertical).mul(fine(featherWidth * 2)).mul(density).toVar('rimeFern')
  const edge = edgeX.min(edgeY).toVar('rimeEdge')
  const grainyEdge = mx_noise_float(position.mul(31).add(2.7)).mul(0.28).add(mx_noise_float(position.mul(91).add(8.1)).mul(0.12))
  const boundary = grainyEdge.add(0.4).mul(reach)
  const frost = edge.div(boundary).smoothstep(1, 0.12).clamp().mul(density).toVar('rimeFrost')
  const snowy = luminance.smoothstep(0.58, 0.96).mul(0.35)
  // Small ice grains inherit the former material’s sparkling response, but mostly sit in
  // frost or where the image is already snowy, so normal prints retain their color.
  const square = position.div(grainPitch)
  const grainCell = square.floor()
  const localGrain = square.fract().sub(0.5).mul(grainPitch)
  const grainRandom = mx_cell_noise_vec3(vec3(grainCell, 31.7))
  const radius = grainRandom.x.pow(2).mul(grainRadius * 0.8).add(grainRadius * 0.2)
  const grain = insideBy(localGrain.length().sub(radius), pixel).mul(step(grainRandom.y, frost.max(snowy).mul(0.82))).mul(fine(grainPitch * 0.7)).mul(density).toVar('rimeGrain')
  const ice = frost.max(fern).clamp()
  const iceBlue = mix(image, color(hsl.integer(220, 45, 94)), ice.mul(0.72))
  const frosted = mix(iceBlue, color(hsl.integer(210, 28, 99)), fern.mul(0.82))
  const milky = image.mul(vec3(0.93, 0.97, 1)).add(color(hsl.integer(211, 70, 91)).mul(grain.mul(0.055)))
  material.colorNode = mix(frosted, milky, grain.mul(0.22))
  // Each fern and grain has a broad facet, not a screen-space derivative normal, so its
  // glints stay coherent while the camera moves around the print.
  const facet = grainRandom.xy.sub(0.5).mul(2).mul(grain.mul(0.42)).add(vec2(fern, fern.mul(0.3)).mul(featherHeight / featherWidth))
  material.normalNode = slopeNormal(facet)
  material.roughnessNode = mix(float(0.36), float(0.68), frost).mul(grain.oneMinus().mul(0.82).add(0.18))
  material.clearcoatNode = frost.max(grain.mul(sparkle)).mul(0.88)
  material.clearcoatRoughnessNode = mix(float(0.08), float(0.32), frost)
  material.iorNode = mix(float(1.45), float(1.31), ice)
}
